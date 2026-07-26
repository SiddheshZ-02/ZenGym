import { createThemedStyles } from "@/constants/responsive";
import { useRootTrustStore } from "@/store/securityStore";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const useStyles = createThemedStyles((_, responsive) => {
  const { spacing, radius, fontSizes } = responsive;

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: "rgba(0,0,0,0.96)" },
    modalCenter: { flex: 1, justifyContent: "center", padding: spacing.xl },
    dangerBanner: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      zIndex: 9999,
      paddingTop: spacing.sm,
      paddingBottom: spacing.sm,
      paddingHorizontal: spacing.md,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      backgroundColor: "#b91c1c",
      borderBottomWidth: 1,
      borderBottomColor: "#7f1d1d",
    },
    bannerText: {
      color: "#fff",
      fontWeight: "700",
      fontSize: fontSizes.sm,
      flex: 1,
    },
    card: {
      backgroundColor: "#111",
      borderColor: "#374151",
      borderWidth: 1,
      borderRadius: radius.lg,
      padding: spacing.xl,
    },
    title: {
      color: "#f87171",
      fontSize: fontSizes.xl,
      fontWeight: "800",
      marginTop: spacing.md,
      marginBottom: spacing.sm,
      textAlign: "center",
    },
    subtitle: {
      color: "#d1d5db",
      fontSize: fontSizes.md,
      lineHeight: 24,
      marginBottom: spacing.lg,
      textAlign: "center",
    },
    findingsBox: {
      backgroundColor: "#000",
      borderRadius: radius.md,
      padding: spacing.md,
      marginBottom: spacing.lg,
      maxHeight: 180,
    },
    findingRow: {
      flexDirection: "row",
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    findingText: {
      color: "#fca5a5",
      fontSize: fontSizes.sm,
      flex: 1,
      lineHeight: 20,
    },
    buttonPrimary: {
      backgroundColor: "#ef4444",
      paddingVertical: spacing.md,
      borderRadius: radius.md,
      alignItems: "center",
      marginBottom: spacing.sm,
    },
    buttonPrimaryText: {
      color: "#fff",
      fontWeight: "700",
      fontSize: fontSizes.md,
    },
    buttonSecondary: {
      borderWidth: 1,
      borderColor: "#4b5563",
      paddingVertical: spacing.md,
      borderRadius: radius.md,
      alignItems: "center",
    },
    buttonSecondaryText: {
      color: "#d1d5db",
      fontWeight: "600",
      fontSize: fontSizes.md,
    },
    spinnerWrap: {
      alignItems: "center",
      justifyContent: "center",
      flex: 1,
      gap: spacing.md,
    },
    spinnerText: {
      color: "#9ca3af",
      fontSize: fontSizes.md,
    },
  });
});

export function JailbreakWarning() {
  const styles = useStyles();
  const router = useRouter();
  const { trustLevel, findings, signOut } = useRootTrustStore();
  const onSignOut = useCallback(() => signOut(), [signOut]);

  if (trustLevel === "checking") {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.spinnerWrap}>
          <ActivityIndicator size="large" color="#32CD32" />
          <Text style={styles.spinnerText}>Verifying device integrity…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (trustLevel !== "untrusted") return null;

  return (
    <Modal
      visible
      transparent={false}
      animationType="fade"
      onRequestClose={() => undefined}
    >
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.modalCenter}>
          <View style={styles.card}>
            <View style={{ alignItems: "center" }}>
              <Ionicons name="shield-half-outline" size={64} color="#ef4444" />
              <Text style={styles.title}>Device Compromised</Text>
              <Text style={styles.subtitle}>
                Your device appears to be rooted or jailbroken. Running ZenGym
                on a compromised device can expose your account, workouts, and
                payment data.
              </Text>
            </View>

            {findings.length > 0 ? (
              <ScrollView style={styles.findingsBox}>
                {findings.map((f, i) => (
                  <View key={i} style={styles.findingRow}>
                    <Ionicons
                      name={f.flagged ? "alert-circle" : "information-circle"}
                      size={18}
                      color={f.flagged ? "#f87171" : "#60a5fa"}
                    />
                    <Text numberOfLines={4} style={styles.findingText}>
                      {f.description}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            ) : null}

            <TouchableOpacity
              style={styles.buttonPrimary}
              activeOpacity={0.7}
              onPress={onSignOut}
            >
              <Text style={styles.buttonPrimaryText}>Sign Out & Lock</Text>
            </TouchableOpacity>

            <View style={{ marginTop: 24, alignItems: "center" }}>
              <Text
                style={{
                  color: "#6b7280",
                  fontSize: 12,
                  textDecorationLine: "underline",
                }}
                onPress={() =>
                  Linking.openURL(
                    "https://support.apple.com/en-us/HT201954",
                  ).catch(() => undefined)
                }
              >
                Learn why jailbreaking is unsafe
              </Text>
              <Text
                style={{
                  color: "#6b7280",
                  fontSize: 12,
                  marginTop: 4,
                  textDecorationLine: "underline",
                }}
                onPress={() => (router.canGoBack() ? router.back() : undefined)}
              >
                Return to previous screen
              </Text>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

export function ScreenCaptureBanner() {
  const styles = useStyles();
  const { isRecordingOrScreenshot } = useRootTrustStore();
  if (!isRecordingOrScreenshot) return null;

  return (
    <View style={styles.dangerBanner} pointerEvents="none">
      <Ionicons name="eye-outline" size={18} color="#fff" />
      <Text style={styles.bannerText}>
        Screen recording detected — content is hidden.
      </Text>
    </View>
  );
}

export function SecurityOverlay() {
  return (
    <>
      <ScreenCaptureBanner />
      <JailbreakWarning />
    </>
  );
}
