import { supabase } from "@/services/supabaseClient";
import { AuthError, Session, User } from "@supabase/supabase-js";
import { Platform } from "react-native";
import { create } from "zustand";
import { clearUserApiCache } from "./apiCache";

const getDataStore = () => require("./dataStore").useDataStore;
const getProfileStore = () => require("./profileStore").useProfileStore;
const getNotificationStore = () => require("./notificationStore").useNotificationStore;

function clearUserData(userId?: string) {
  getDataStore().setState({
    workoutList: [],
    workoutListLoaded: false,
    workoutLoading: false,
  });
  getProfileStore().getState().clearProfile();
  getNotificationStore().getState().clearReminderSetting();
  if (userId) void clearUserApiCache(userId);
}

async function getNativeGoogleSignin() {
  if (Platform.OS === "web") return null;

  try {
    const googleSigninModule =
      await import("@react-native-google-signin/google-signin");
    const GoogleSignin = googleSigninModule.GoogleSignin;
    GoogleSignin.configure({
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
      scopes: [
        "https://www.googleapis.com/auth/userinfo.profile",
        "https://www.googleapis.com/auth/userinfo.email",
      ],
    });
    return {
      GoogleSignin,
      statusCodes: googleSigninModule.statusCodes,
    };
  } catch (error) {
    console.error(
      "Native Google Sign-In is unavailable. A development build is required.",
      error,
    );
    return null;
  }
}

const GENERIC_AUTH_ERROR = "Invalid email or password";
const GENERIC_ACTION_ERROR = "Something went wrong. Please try again.";
type UnauthenticatedRedirect =
  | "/Screen/Auth/LoginScreen"
  | "/Screen/Auth/SignupScreen";

function sanitizeAuthErrorMessage(
  err: unknown,
  context: "login" | "signup" | "oauth" | "signout" | "delete",
): string {
  if (context === "login") return GENERIC_AUTH_ERROR;
  if (err instanceof AuthError) {
    switch (err.status) {
      case 400:
        if (context === "signup") return GENERIC_ACTION_ERROR;
        return GENERIC_AUTH_ERROR;
      case 401:
        return GENERIC_AUTH_ERROR;
      case 403:
        return GENERIC_ACTION_ERROR;
      case 422:
        if (context === "signup") return "Invalid email format";
        return GENERIC_ACTION_ERROR;
      case 429:
        return "Too many attempts. Please try again later.";
      default:
        return GENERIC_ACTION_ERROR;
    }
  }
  return GENERIC_ACTION_ERROR;
}

function toSafeAuthError(error: AuthError, safeMsg: string): AuthError {
  try {
    Object.defineProperty(error, "message", { value: safeMsg, writable: true });
  } catch {
    (error as any).message = safeMsg;
  }
  return error;
}

interface AuthState {
  session: Session | null;
  user: User | null;
  loading: boolean;
  error: string | null;
  initialized: boolean;
  unauthenticatedRedirect: UnauthenticatedRedirect;
  initializeAuth: () => () => void;
  signUp: (
    email: string,
    password: string,
  ) => Promise<{ error: AuthError | null }>;
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ error: AuthError | null }>;
  signInWithGoogle: () => Promise<{ error: AuthError | null }>;
  signOut: (redirectTo?: UnauthenticatedRedirect) => Promise<void>;
  deleteAccount: () => Promise<{ error: string | null }>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  session: null,
  user: null,
  loading: false,
  error: null,
  initialized: false,
  unauthenticatedRedirect: "/Screen/Auth/LoginScreen",

  initializeAuth: () => {
    let active = true;
    let lastFetchedUserId = get().user?.id ?? null;

    const applySession = (session: Session | null) => {
      if (!active) return;

      const user = session?.user ?? null;
      const userId = user?.id ?? null;
      set({ session, user, initialized: true });

      if (userId === lastFetchedUserId) return;
      const previousUserId = lastFetchedUserId;
      lastFetchedUserId = userId;

      if (previousUserId) clearUserData(previousUserId);

      if (userId) {
        void Promise.resolve()
          .then(async () => {
            await Promise.all([
              getDataStore().getState().fetchWorkoutList(),
              getProfileStore().getState().fetchProfile(),
            ]);
          })
          .catch((error) => {
            console.error("Error initializing data/profile:", error);
          });
        return;
      }

      clearUserData();
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      applySession(session);
    });

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        applySession(data.session);
      })
      .catch((error) => {
        if (!active) return;
        console.error("Auth initialization error:", error);
        set({ initialized: true });
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  },

  signUp: async (email: string, password: string) => {
    set({ loading: true, error: null });
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: "zengym://auth-callback" },
      });
      if (error) {
        const safeMsg = sanitizeAuthErrorMessage(error, "signup");
        console.error(
          "SignUp error (raw, server-only):",
          error.message,
          error.status,
        );
        set({ error: safeMsg });
        return { error: toSafeAuthError(error, safeMsg) };
      }
      return { error: null };
    } finally {
      set({ loading: false });
    }
  },

  signIn: async (email: string, password: string) => {
    set({ loading: true, error: null });
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        const safeMsg = sanitizeAuthErrorMessage(error, "login");
        console.error(
          "SignIn error (raw, server-only):",
          error.message,
          error.status,
        );
        set({ error: safeMsg });
        return { error: toSafeAuthError(error, safeMsg) };
      }
      return { error: null };
    } finally {
      set({ loading: false });
    }
  },

  signInWithGoogle: async () => {
    set({ loading: true, error: null });
    try {
      if (Platform.OS === "web") {
        // Web OAuth flow
        const redirectTo =
          typeof window !== "undefined"
            ? `${window.location.origin}/auth-callback`
            : "zengym://auth-callback";

        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo,
            queryParams: {
              prompt: "select_account", // This forces the account picker on web
            },
          },
        });

        if (error) {
          const safeMsg = sanitizeAuthErrorMessage(error, "oauth");
          console.error("Google sign-in web error (raw):", error.message);
          set({ error: safeMsg });
          return { error: toSafeAuthError(error, safeMsg) };
        }
      } else {
        // Native Google Sign-In
        const googleSigninModule = await getNativeGoogleSignin();
        if (!googleSigninModule) {
          const error = new AuthError(
            "Google sign-in is unavailable. Install a development build.",
            400,
          );
          set({ error: error.message });
          return { error };
        }
        const { GoogleSignin } = googleSigninModule;

        await GoogleSignin.hasPlayServices();
        // Clear any existing sign-in to force account picker
        try {
          await GoogleSignin.signOut();
        } catch {
          // Ignore errors if no user was signed in
        }
        const userInfo = await GoogleSignin.signIn();

        if (!userInfo.data?.idToken) {
          return {
            error: new AuthError("No ID token received", 400) as AuthError,
          };
        }

        const { error } = await supabase.auth.signInWithIdToken({
          provider: "google",
          token: userInfo.data.idToken,
        });

        if (error) {
          const safeMsg = sanitizeAuthErrorMessage(error, "oauth");
          console.error("Native Google sign-in error (raw):", error.message);
          set({ error: safeMsg });
          return { error: toSafeAuthError(error, safeMsg) };
        }
      }
      return { error: null };
    } catch (err: any) {
      let errorMessage = "Something went wrong";
      const googleSigninModule = await getNativeGoogleSignin();
      const statusCodes = googleSigninModule?.statusCodes;
      if (statusCodes && err.code === statusCodes.SIGN_IN_CANCELLED) {
        errorMessage = "Sign-in cancelled";
      } else if (statusCodes && err.code === statusCodes.IN_PROGRESS) {
        errorMessage = "Sign-in in progress";
      } else if (
        statusCodes &&
        err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE
      ) {
        errorMessage = "Play services not available";
      } else if (err.message) {
        errorMessage = err.message;
      }
      const error = new AuthError(errorMessage, 400) as AuthError;
      set({ error: error.message });
      return { error };
    } finally {
      set({ loading: false });
    }
  },

  signOut: async (redirectTo = "/Screen/Auth/LoginScreen") => {
    const previousUserId = get().user?.id;
    set({ loading: true, error: null, unauthenticatedRedirect: redirectTo });
    try {
      // Sign out of Google first if we're on native
      if (Platform.OS !== "web") {
        try {
          const googleSigninModule = await getNativeGoogleSignin();
          if (googleSigninModule) {
            await googleSigninModule.GoogleSignin.signOut();
          }
        } catch (googleErr) {
          console.error("Google sign out error (ignoring):", googleErr);
        }
      }

      const { error } = await supabase.auth.signOut();
      if (error) {
        const safeMsg = sanitizeAuthErrorMessage(error, "signout");
        console.error("Sign out error (raw):", error.message);
        set({ error: safeMsg });
      }
      set({ session: null, user: null });
      clearUserData(previousUserId);
    } catch (error) {
      console.error("Sign out error:", error);
    } finally {
      set({ loading: false });
    }
  },

  deleteAccount: async () => {
    const user = get().user;
    if (!user) {
      return { error: "You must be logged in to delete your account" };
    }
    set({ loading: true, error: null });
    try {
      // Delete user workouts
      await supabase.from("user_workouts").delete().eq("user_id", user.id);

      // Delete user profile
      await supabase.from("profiles").delete().eq("user_id", user.id);

      // Delete all files in user's storage folder
      try {
        const { data: files } = await supabase.storage
          .from("avatars")
          .list(user.id);

        if (files && files.length > 0) {
          const filePaths = files.map((file) => `${user.id}/${file.name}`);
          await supabase.storage.from("avatars").remove(filePaths);
        }
      } catch (storageError) {
        console.error("Storage deletion error:", storageError);
        // Continue even if storage deletion fails
      }

      // Sign out the user
      await get().signOut("/Screen/Auth/SignupScreen");

      return { error: null };
    } catch (error: any) {
      console.error("Delete account error:", error);
      return { error: error.message || "Failed to delete account" };
    } finally {
      set({ loading: false });
    }
  },

  clearError: () => set({ error: null }),
}));
