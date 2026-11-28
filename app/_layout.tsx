import { AuthRouteGuard } from "@/components/AuthRouteGuard";
import NetworkStatusAlert from "@/components/NetworkStatusAlert";
import { AppSystemProvider } from "@/constants/responsive";
import {
  setGlobalScreenCapturePolicy,
  subscribeToCaptureChanges,
} from "@/services/screenCaptureGuard";
import { useAuthStore } from "@/store/authStore";
import { useRootTrustStore } from "@/store/securityStore";
import { showToast } from "@/utils/toast";
import * as NavigationBar from "expo-navigation-bar";
import * as Notifications from "expo-notifications";
import { router, Stack } from "expo-router";
import React, {
  Component,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
} from "react";
import {
  AppState,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

// Root Error Boundary
class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Root Error Boundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={errorStyles.container}>
          <Text style={errorStyles.title}>Oops! Something went wrong.</Text>
          <Text style={errorStyles.message}>
            {this.state.error?.message || "An unexpected error occurred."}
          </Text>
          <TouchableOpacity
            style={errorStyles.button}
            onPress={() => this.setState({ hasError: false, error: null })}
          >
            <Text style={errorStyles.buttonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

const errorStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 16,
  },
  message: {
    fontSize: 16,
    color: "#999",
    textAlign: "center",
    marginBottom: 24,
  },
  button: {
    backgroundColor: "#32CD32",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonText: {
    color: "#000",
    fontSize: 16,
    fontWeight: "bold",
  },
});

const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

const App = () => {
  const { initializeAuth, session, signOut } = useAuthStore();
  const { verifyDeviceTrust, setIsRecordingOrScreenshot } = useRootTrustStore();
  const appState = useRef(AppState.currentState);
  const notificationSub = useRef<any>(null);
  const securityWiredRef = useRef(false);
  const idleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetIdleTimeout = useCallback(() => {
    if (!session) return;
    if (idleTimeoutRef.current) {
      clearTimeout(idleTimeoutRef.current);
    }
    idleTimeoutRef.current = setTimeout(async () => {
      try {
        await signOut();
        showToast("info", "You were signed out due to inactivity.");
      } catch {
        showToast("warning", "Session expired due to inactivity.");
      }
    }, INACTIVITY_TIMEOUT_MS);
  }, [session, signOut]);

  useEffect(() => {
    // Global error handler to catch "Unable to activate keep awake"
    const originalError = console.error;
    console.error = (...args: any[]) => {
      const errorMessage = args.join(" ");
      if (errorMessage.includes("Unable to activate keep awake")) {
        // Ignore this specific error
        return;
      }
      originalError.apply(console, args);
    };

    return () => {
      console.error = originalError;
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      appState.current = nextAppState;
      if (nextAppState === "active") {
        verifyDeviceTrust().catch(() => undefined);
        resetIdleTimeout();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [resetIdleTimeout, verifyDeviceTrust]);

  useEffect(() => {
    resetIdleTimeout();
    return () => {
      if (idleTimeoutRef.current) {
        clearTimeout(idleTimeoutRef.current);
      }
    };
  }, [resetIdleTimeout]);

  useEffect(() => {
    const navigateFromNotification = (response?: any) => {
      router.replace({
        pathname: "/Screen/Auth",
        params: { returnTo: "/TabNavigation/HomeScreen" },
      });
    };

    // Handle tapping on a notification to deep-link into the app
    (async () => {
      try {
        const last = await Notifications.getLastNotificationResponse();
        if (last?.notification) {
          navigateFromNotification(last);
        }
      } catch {
        // ignore
      }

      notificationSub.current =
        Notifications.addNotificationResponseReceivedListener((response) => {
          navigateFromNotification(response);
        });
    })();

    return initializeAuth();
  }, [initializeAuth]);

  // cleanup listener on unmount
  useEffect(() => {
    return () => {
      try {
        notificationSub.current?.remove?.();
      } catch {
        // noop
      }
    };
  }, []);

  useEffect(() => {
    async function setupNavigationBar() {
      try {
        NavigationBar.setStyle("light");
      } catch (e) {
        console.warn("Navigation bar setup error:", e);
      }
    }

    setupNavigationBar();
  }, []);

  useEffect(() => {
    if (securityWiredRef.current) return;
    securityWiredRef.current = true;

    setGlobalScreenCapturePolicy("always");

    const unsubscribeCapture = subscribeToCaptureChanges((active) => {
      setIsRecordingOrScreenshot(active);
      if (active && Platform.OS === "ios") {
        showToast(
          "warning",
          "Recording or screenshot detected — hiding sensitive content.",
        );
      }
      resetIdleTimeout();
    });

    verifyDeviceTrust().catch(() => undefined);

    return () => {
      unsubscribeCapture?.();
    };
  }, [resetIdleTimeout, setIsRecordingOrScreenshot, verifyDeviceTrust]);

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AppSystemProvider>
          <View
            style={{ flex: 1, backgroundColor: "#000" }}
            onStartShouldSetResponderCapture={() => {
              resetIdleTimeout();
              return false;
            }}
          >
            <NetworkStatusAlert />
            <AuthRouteGuard>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="Screen/Auth/index" />
                <Stack.Screen
                  name="Screen/Auth/LoginScreen"
                  options={{
                    animation: "slide_from_left",
                    animationTypeForReplace: "push",
                  }}
                />
                <Stack.Screen name="Screen/Auth/SignupScreen"  options={{
                    animation: "slide_from_right",
                    animationTypeForReplace: "push",
                  }} />
                <Stack.Screen name="TabNavigation"  options={{
                    animation: "slide_from_right",
                    animationTypeForReplace: "push",
                  }}/>
                <Stack.Screen name="Screen/BodyPart/BodyPartScreen" />
                <Stack.Screen name="Screen/ExerciseDetails/ExerciseDetailsScreen" />
                <Stack.Screen name="Screen/Profile/ProfileScreen" />
                <Stack.Screen name="Screen/Products/ProductsScreen" />
                <Stack.Screen name="Screen/Plans/PlansScreen" />
              </Stack>
            </AuthRouteGuard>

            <Toast />
          </View>
        </AppSystemProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
};

export default App;
