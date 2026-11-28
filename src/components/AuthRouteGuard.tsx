import { useAuthStore } from "@/store/authStore";
import { useRootNavigationState, useRouter, useSegments } from "expo-router";
import React, { ReactNode, useEffect, useRef } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

function userHasAccess(
  session: boolean,
  segments: string[],
): "ok" | "redirect-to-login" | "redirect-to-home" {
  const firstSegment = segments[0];

  if (!firstSegment) {
    return "ok";
  }

  const isTabArea = firstSegment === "TabNavigation";
  if (isTabArea && !session) {
    return "redirect-to-login";
  }

  if (firstSegment === "Screen") {
    if (segments[1] === "Auth") {
      if (segments.length === 2) return "ok";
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
  const { session, initialized, unauthenticatedRedirect } = useAuthStore();
  const hasSession = !!session;
  const redirectingTo = useRef<string | null>(null);

  useEffect(() => {
    if (!initialized) return;
    if (!navigationState?.key) return;

    const decision = userHasAccess(hasSession, segments as string[]);

    if (decision === "ok") {
      redirectingTo.current = null;
      return;
    }

    const target =
      decision === "redirect-to-login"
        ? unauthenticatedRedirect
        : "/TabNavigation/HomeScreen";
    if (redirectingTo.current === target) return;

    redirectingTo.current = target;
    router.replace(target);
  }, [
    initialized,
    segments,
    hasSession,
    unauthenticatedRedirect,
    navigationState?.key,
    router,
  ]);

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
