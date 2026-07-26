import { useAuthStore } from "@/store/authStore";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

export default function AuthCallbackScreen() {
  const router = useRouter();
  const { initialized, session, error } = useAuthStore();

  useEffect(() => {
    if (!initialized) return;

    if (session) {
      router.replace({ pathname: "/TabNavigation/HomeScreen" });
    } else {
      router.replace({ pathname: "/Screen/Auth/LoginScreen" });
    }
  }, [initialized, session, error, router]);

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
