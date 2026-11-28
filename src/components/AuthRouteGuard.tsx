import { useAuthStore } from "@/store/authStore";
import { useRootNavigationState, useRouter, useSegments } from "expo-router";
import React, { ReactNode, useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

const TAB_REQUIRED_AUTH_FIRST_SEGMENT = new Set(["TabNavigation"]);

function userHasAccess(
  session: boolean,
  segments: string[],
): "ok" | "redirect-to-login" | "redirect-to-home" {
  const firstSegment = segments[0];

  if (!firstSegment) {
    return "ok";
  }

  const isTabArea = TAB_REQUIRED_AUTH_FIRST_SEGMENT.has(firstSegment);
  if (isTabArea && !session) {
    return "redirect-to-login";
  }

  if (firstSegment === "Screen") {
    if (segments[1] === "Auth") {
      if (session) return "redirect-to-home";
    } else if (!session) {
      return "redirect-to-login";
    }
  }

  return "ok";
}

interface AuthRouteGuardProps {
  children: ReactNode;
}

function LoadingSplash() {
  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color="#32CD32" />
      <Text style={styles.loadingText}>Securing your session…</Text>
    </View>
  );
}

export function AuthRouteGuard({ children }: AuthRouteGuardProps) {
  const router = useRouter();
  const segments = useSegments();
  const navigationState = useRootNavigationState();
  const { session, initialized } = useAuthStore();
  const hasSession = !!session;

  useEffect(() => {
    if (!initialized) return;
    if (!navigationState?.key) return;

    const decision = userHasAccess(hasSession, segments as string[]);

    if (decision === "redirect-to-login") {
      try {
        router.replace("/Screen/Auth/LoginScreen");
      } catch {
        router.replace("/Screen/Auth");
      }
    } else if (decision === "redirect-to-home") {
      router.replace("/TabNavigation/HomeScreen");
    }
  }, [initialized, segments, hasSession, navigationState?.key, router]);

  const isSplashRoute =
    segments[0] === "Screen" && segments[1] === "Auth" && segments.length === 2;

  if (!initialized) {
    if (isSplashRoute) {
      return <>{children}</>;
    }
    return <LoadingSplash />;
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  loadingText: {
    color: "#888",
    fontSize: 14,
  },
});

export default AuthRouteGuard;
