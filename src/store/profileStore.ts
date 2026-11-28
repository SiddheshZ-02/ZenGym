import { supabase } from "@/services/supabaseClient";
import { validateUsername } from "@/utils/validation";
import {
  createApiCacheKey,
  dedupeApiRequest,
  isApiCacheFresh,
  readApiCache,
  writeApiCache,
} from "./apiCache";
import { Alert } from "react-native";
import { create } from "zustand";

const getAuthStore = () => require("./authStore").useAuthStore;
const PROFILE_CACHE_MAX_AGE = 5 * 60 * 1000;

export interface Profile {
  id: number;
  user_id: string;
  username: string | null;
  avatar_url: string | null;
  created_at?: string;
}

interface ProfileState {
  profile: Profile | null;
  loading: boolean;
  uploading: boolean;
  error: string | null;
  fetchProfile: (forceRefresh?: boolean) => Promise<void>;
  updateUsername: (username: string) => Promise<{ error: string | null }>;
  uploadAvatar: (uri: string) => Promise<{ error: string | null }>;
  clearProfile: () => void;
}

const AVATAR_BUCKET = "avatars";

export const useProfileStore = create<ProfileState>((set, get) => ({
  profile: null,
  loading: false,
  uploading: false,
  error: null,

  fetchProfile: async (forceRefresh = false) => {
    const user = getAuthStore().getState().user;
    if (!user) {
      set({ profile: null, loading: false });
      return;
    }

    const cacheKey = createApiCacheKey("user", user.id, "profile");
    const cached = await readApiCache<Profile | null>(cacheKey);
    if (getAuthStore().getState().user?.id !== user.id) return;

    if (cached) {
      set({ profile: cached.value, loading: false, error: null });
      if (!forceRefresh && isApiCacheFresh(cached, PROFILE_CACHE_MAX_AGE)) {
        return;
      }
    } else {
      set({ loading: get().profile === null, error: null });
    }

    try {
      const profile = await dedupeApiRequest(cacheKey, async () => {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, user_id, username, avatar_url, created_at")
          .eq("user_id", user.id)
          .maybeSingle();

        if (error) throw error;
        const result = data as Profile | null;
        if (getAuthStore().getState().user?.id === user.id) {
          await writeApiCache(cacheKey, result);
        }
        return result;
      });
      if (getAuthStore().getState().user?.id !== user.id) return;
      set({ profile, loading: false, error: null });
    } catch (error: any) {
      console.error("Error fetching profile:", error);
      if (getAuthStore().getState().user?.id === user.id) {
        set({ error: error.message, loading: false });
      }
      Alert.alert(
        "Network Error",
        "Failed to load profile. Please check your internet connection.",
      );
    }
  },

  updateUsername: async (username: string) => {
    const user = getAuthStore().getState().user;
    const trimmed = username.trim();
    if (!user || !trimmed) {
      return { error: "Username cannot be empty" };
    }

    const usernameCheck = validateUsername(trimmed);
    if (!usernameCheck.valid) {
      return { error: usernameCheck.message ?? "Invalid username" };
    }

    set({ loading: true, error: null });
    try {
      const { data: updatedData, error: updateError } = await supabase
        .from("profiles")
        .update({ username: trimmed })
        .eq("user_id", user.id)
        .select("id, user_id, username, avatar_url, created_at")
        .maybeSingle();

      if (updateError) throw updateError;

      if (updatedData) {
        if (getAuthStore().getState().user?.id === user.id) {
          set({ profile: updatedData, loading: false });
          await writeApiCache(
            createApiCacheKey("user", user.id, "profile"),
            updatedData,
          );
        }
        return { error: null };
      }

      const { data: insertedData, error: insertError } = await supabase
        .from("profiles")
        .insert({ user_id: user.id, username: trimmed })
        .select("id, user_id, username, avatar_url, created_at")
        .maybeSingle();

      if (insertError) throw insertError;
      if (getAuthStore().getState().user?.id === user.id) {
        set({ profile: insertedData, loading: false });
        await writeApiCache(
          createApiCacheKey("user", user.id, "profile"),
          insertedData,
        );
      }
      return { error: null };
    } catch (error: any) {
      console.error("Error updating username:", error);
      set({ error: error.message, loading: false });
      Alert.alert(
        "Update Error",
        "Failed to update username. Please try again.",
      );
      return { error: error.message };
    }
  },

  uploadAvatar: async (uri: string) => {
    const user = getAuthStore().getState().user;
    if (!user) {
      return { error: "You must be logged in to update your avatar" };
    }

    set({ uploading: true, error: null });
    try {
      const filePath = `${user.id}/avatar.jpg`;
      const response = await fetch(uri);
      const arrayBuffer = await response.arrayBuffer();

      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(filePath, arrayBuffer, {
          contentType: "image/jpeg",
          upsert: true,
        });

      if (uploadError) {
        if (uploadError.message?.includes("Bucket not found")) {
          throw new Error(
            'Storage bucket "avatars" not found. Create it in Supabase Dashboard → Storage.',
          );
        }
        throw uploadError;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(filePath);

      const avatarUrl = `${publicUrl}?t=${Date.now()}`;

      const previousAvatarPath = get().profile?.avatar_url?.match(
        /avatars\/(.+?)(?:\\?|$)/,
      )?.[1];

      if (previousAvatarPath && previousAvatarPath !== filePath) {
        await supabase.storage.from(AVATAR_BUCKET).remove([previousAvatarPath]);
      }

      const { data: updatedData, error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: avatarUrl })
        .eq("user_id", user.id)
        .select("id, user_id, username, avatar_url, created_at")
        .maybeSingle();

      if (updateError) throw updateError;

      if (updatedData) {
        if (getAuthStore().getState().user?.id === user.id) {
          set({ profile: updatedData, uploading: false });
          await writeApiCache(
            createApiCacheKey("user", user.id, "profile"),
            updatedData,
          );
        }
        return { error: null };
      }

      const { data: insertedData, error: insertError } = await supabase
        .from("profiles")
        .insert({ user_id: user.id, avatar_url: avatarUrl })
        .select("id, user_id, username, avatar_url, created_at")
        .maybeSingle();

      if (insertError) throw insertError;
      if (getAuthStore().getState().user?.id === user.id) {
        set({ profile: insertedData, uploading: false });
        await writeApiCache(
          createApiCacheKey("user", user.id, "profile"),
          insertedData,
        );
      }
      return { error: null };
    } catch (error: any) {
      console.error("Error uploading avatar:", error);
      set({ error: error.message, uploading: false });
      Alert.alert(
        "Network Error",
        "Failed to upload avatar. Please check your internet connection.",
      );
      return { error: error.message };
    }
  },

  clearProfile: () =>
    set({ profile: null, loading: false, uploading: false, error: null }),
}));
