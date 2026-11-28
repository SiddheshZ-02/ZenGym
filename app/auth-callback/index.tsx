import { useAuthStore } from "@/store/authStore";
import { supabase } from "@/services/supabaseClient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { ActivityIndicator, View } from "react-native";

export default function AuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const { initialized, session, error } = useAuthStore();
  const exchangeStarted = useRef(false);

  useEffect(() => {
    const code =
      typeof params.code === "string" ? params.code : undefined;
    if (code && !exchangeStarted.current) {
      exchangeStarted.current = true;
      void supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
        if (error) {
          console.error("OAuth code exchange failed:", error.message);
          router.replace({ pathname: "/Screen/Auth/LoginScreen" });
        }
      }).catch((exchangeError) => {
        console.error("OAuth code exchange failed:", exchangeError);
        router.replace({ pathname: "/Screen/Auth/LoginScreen" });
      });
    }
  }, [params.code, router]);

  useEffect(() => {
    if (!initialized) return;
    const code =
      typeof params.code === "string" ? params.code : undefined;

    if (session) {
      router.replace({ pathname: "/TabNavigation/HomeScreen" });
    } else if (code && exchangeStarted.current) {
      return;
    } else {
      router.replace({ pathname: "/Screen/Auth/LoginScreen" });
    }
  }, [initialized, session, error, params.code, router]);

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#1a1a1a",
      }}
    >
      <ActivityIndicator size="large" color="#32CD32" />
    </View>
  );
}
