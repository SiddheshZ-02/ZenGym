import { createThemedStyles } from "@/constants/responsive";
import { useScreenGuard } from "@/services/screenCaptureGuard";
import { useAuthStore } from "@/store/authStore";
import { useProfileStore } from "@/store/profileStore";
import { showToast } from "@/utils/toast";
import { AntDesign, Feather, Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const useStyles = createThemedStyles((_, responsive) => {
  const { spacing, radius, fontSizes, ms, containerMaxWidth } = responsive;

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: "#000",
    },
    screen: {
      flex: 1,
      backgroundColor: "#000",
    },
    header: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: "#333",
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      maxWidth: containerMaxWidth,
      width: "100%",
      alignSelf: "center",
    },
    headerSpacer: {
      padding: spacing.xs,
    },
    headerCenter: {
      flex: 1,
      alignItems: "center",
    },
    headerTitle: {
      fontSize: fontSizes.xl,
      fontWeight: "bold",
      color: "#32CD32",
    },
    logoutButton: {
      padding: spacing.sm,
      backgroundColor: "#2a2a2a",
      borderRadius: radius.md,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.xl,
      alignItems: "center",
    },
    content: {
      width: "100%",
      maxWidth: containerMaxWidth ?? 440,
      alignItems: "center",
    },
    avatarSection: {
      alignItems: "center",
      marginBottom: spacing.xl,
    },
    avatarWrap: {
      width: ms(120),
      height: ms(120),
      borderRadius: ms(60),
      borderWidth: 3,
      borderColor: "#32CD32",
      overflow: "hidden",
      backgroundColor: "#1a1a1a",
      alignItems: "center",
      justifyContent: "center",
    },
    avatarImage: {
      width: "100%",
      height: "100%",
    },
    changePhotoBtn: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: "#2a2a2a",
      borderRadius: radius.md,
      gap: spacing.xs,
    },
    changePhotoText: {
      color: "#32CD32",
      fontSize: fontSizes.md,
      fontWeight: "600",
    },
    card: {
      width: "100%",
      backgroundColor: "#1a1a1a",
      borderRadius: radius.lg,
      padding: spacing.lg,
      marginBottom: spacing.md,
    },
    label: {
      fontSize: fontSizes.sm,
      color: "#888",
      marginBottom: spacing.xs,
    },
    value: {
      fontSize: fontSizes.md,
      color: "#fff",
    },
    input: {
      backgroundColor: "#2d2d2d",
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: ms(14),
      color: "#fff",
      fontSize: fontSizes.md,
    },
    saveBtn: {
      backgroundColor: "#32CD32",
      borderRadius: radius.md,
      paddingVertical: ms(14),
      alignItems: "center",
      marginTop: spacing.md,
    },
    saveBtnText: {
      color: "#fff",
      fontSize: fontSizes.md,
      fontWeight: "600",
    },
    deleteAccountBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      width: "100%",
      backgroundColor: "#2a2a2a",
      borderRadius: radius.md,
      paddingVertical: ms(16),
      marginTop: spacing.lg,
      gap: spacing.sm,
    },
    deleteAccountText: {
      color: "#FF4444",
      fontSize: fontSizes.md,
      fontWeight: "600",
    },
    loadingWrap: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    logoutModalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.7)",
      justifyContent: "center",
      alignItems: "center",
      padding: spacing.lg,
    },
    logoutModalCard: {
      width: "100%",
      maxWidth: 400,
      backgroundColor: "#1a1a1a",
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: "#32CD32",
      padding: spacing.lg,
      alignItems: "center",
    },
    logoutModalTitle: {
      color: "#fff",
      fontSize: fontSizes.xl,
      fontWeight: "700",
      marginBottom: spacing.sm,
    },
    logoutModalMessage: {
      color: "#ccc",
      fontSize: fontSizes.md,
      textAlign: "center",
      marginBottom: spacing.lg,
    },
    logoutModalActions: {
      width: "100%",
      flexDirection: "row",
      gap: spacing.sm,
    },
    logoutModalButton: {
      flex: 1,
      minHeight: 48,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    logoutCancelButton: {
      backgroundColor: "#2a2a2a",
    },
    logoutConfirmButton: {
      backgroundColor: "#32CD32",
    },
    logoutCancelText: {
      color: "#fff",
      fontSize: fontSizes.md,
      fontWeight: "600",
    },
    logoutConfirmText: {
      color: "#000",
      fontSize: fontSizes.md,
      fontWeight: "700",
    },
    deleteModalCard: {
      width: "100%",
      maxWidth: 400,
      backgroundColor: "#1a1a1a",
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: "#FF4444",
      padding: spacing.lg,
      alignItems: "center",
    },

    deleteModalTitle: {
      color: "#FF4444",
      fontSize: fontSizes.xl,
      fontWeight: "700",
      marginBottom: spacing.sm,
    },

    deleteModalMessage: {
      color: "#ccc",
      fontSize: fontSizes.md,
      textAlign: "center",
      marginBottom: spacing.lg,
    },

    deleteConfirmButton: {
      backgroundColor: "#FF4444",
    },

    deleteConfirmText: {
      color: "#fff",
      fontSize: fontSizes.md,
      fontWeight: "700",
    },
    photoModalCard: {
      width: "100%",
      maxWidth: 400,
      backgroundColor: "#1a1a1a",
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: "#32CD32",
      padding: spacing.lg,
      alignItems: "center",
    },

    photoModalTitle: {
      color: "#fff",
      fontSize: fontSizes.xl,
      fontWeight: "700",
      marginBottom: spacing.sm,
    },

    photoModalMessage: {
      color: "#ccc",
      fontSize: fontSizes.md,
      textAlign: "center",
      marginBottom: spacing.lg,
    },

    photoOptionButton: {
      width: "100%",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#2a2a2a",
      borderRadius: radius.md,
      paddingVertical: ms(14),
      marginBottom: spacing.sm,
      gap: spacing.sm,
    },

    photoOptionText: {
      color: "#32CD32",
      fontSize: fontSizes.md,
      fontWeight: "600",
    },

    photoCancelButton: {
      width: "100%",
      backgroundColor: "#333",
      borderRadius: radius.md,
      paddingVertical: ms(14),
      alignItems: "center",
      marginTop: spacing.xs,
    },

    photoCancelText: {
      color: "#fff",
      fontSize: fontSizes.md,
      fontWeight: "600",
    },
  });
});

const ProfileScreen = () => {
  const router = useRouter();
  const styles = useStyles();
  const { user, signOut, deleteAccount } = useAuthStore();
  const {
    profile,
    loading,
    uploading,
    fetchProfile,
    updateUsername,
    uploadAvatar,
  } = useProfileStore();
  const [usernameDraft, setUsernameDraft] = useState<{
    profileUsername: string | null;
    value: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [photoModalVisible, setPhotoModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const profileUsername = profile?.username ?? null;
  const username =
    usernameDraft?.profileUsername === profileUsername
      ? usernameDraft.value
      : (profileUsername ?? "");
  const avatarFailed =
    !!profile?.avatar_url && failedAvatarUrl === profile.avatar_url;

  useScreenGuard({
    preventCapture: true,
    onCaptureDetected: () => {
      showToast(
        "warning",
        "Profile page is personal — screenshot / recording blocked.",
      );
    },
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchProfile(true);
    setRefreshing(false);
  };

  const pickImage = async (source: "camera" | "library") => {
    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      showToast(
        "error",
        source === "camera"
          ? "Camera permission is required to take a photo"
          : "Photo library permission is required",
      );
      return;
    }

    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
          });

    if (result.canceled || !result.assets[0]) return;

    const { error } = await uploadAvatar(result.assets[0].uri);
    if (error) {
      showToast("error", error);
    } else {
      showToast("success", "Profile photo updated!");
    }
  };

  const handleChangePhoto = () => {
    setPhotoModalVisible(true);
  };

  const handleSaveUsername = async () => {
    if (!username.trim()) {
      showToast("error", "Username cannot be empty");
      return;
    }

    setSaving(true);
    const { error } = await updateUsername(username);
    setSaving(false);

    if (error) {
      showToast("error", error);
    } else {
      showToast("success", "Username updated!");
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    await signOut();
    showToast("success", "Logged out successfully!");
  };

  const handleDeleteAccount = () => {
    setDeleteModalVisible(true);
  };

  const confirmDeleteAccount = async () => {
    setDeleting(true);

    const { error } = await deleteAccount();

    setDeleting(false);

    if (error) {
      showToast("error", error);
    } else {
      setDeleteModalVisible(false);
      showToast("success", "Account deleted successfully!");
    }
  };

  if (loading && !profile) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#32CD32" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerSpacer}
            onPress={() => router.back()}
          >
            <Feather name="chevron-left" size={30} color="#32CD32" />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>My Profile</Text>
          </View>
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={() => setLogoutModalVisible(true)}
          >
            <AntDesign name="logout" size={24} color="#FF4444" />
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={["#32CD32"]}
                tintColor="#32CD32"
              />
            }
          >
            <View style={styles.content}>
              <View style={styles.avatarSection}>
                <TouchableOpacity
                  style={styles.avatarWrap}
                  onPress={handleChangePhoto}
                  disabled={uploading}
                  activeOpacity={0.8}
                >
                  {uploading ? (
                    <ActivityIndicator size="large" color="#32CD32" />
                  ) : profile?.avatar_url && !avatarFailed ? (
                    <Image
                      source={{ uri: profile.avatar_url }}
                      style={styles.avatarImage}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                      onError={() => setFailedAvatarUrl(profile.avatar_url)}
                    />
                  ) : (
                    <Ionicons name="person" size={56} color="#32CD32" />
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.changePhotoBtn}
                  onPress={handleChangePhoto}
                  disabled={uploading}
                >
                  <Ionicons name="camera" size={20} color="#32CD32" />
                  <Text style={styles.changePhotoText}>Change Photo</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.card}>
                <Text style={styles.label}>Email</Text>
                <Text style={styles.value}>{user?.email ?? "—"}</Text>
              </View>

              <View style={styles.card}>
                <Text style={styles.label}>Username</Text>
                <TextInput
                  style={styles.input}
                  value={username}
                  onChangeText={(value) =>
                    setUsernameDraft({ profileUsername, value })
                  }
                  placeholder="Enter username"
                  placeholderTextColor="#888"
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSaveUsername}
                  disabled={saving || loading}
                >
                  {saving ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.saveBtnText}>Save Username</Text>
                  )}
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.deleteAccountBtn}
                onPress={handleDeleteAccount}
                disabled={deleting}
              >
                {deleting ? (
                  <ActivityIndicator color="#FF4444" />
                ) : (
                  <>
                    <AntDesign name="delete" size={22} color="#FF4444" />
                    <Text style={styles.deleteAccountText}>Delete Account</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
      <Modal
        visible={logoutModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutModalVisible(false)}
      >
        <View style={styles.logoutModalOverlay}>
          <View style={styles.logoutModalCard}>
            <Text style={styles.logoutModalTitle}>Log Out?</Text>
            <Text style={styles.logoutModalMessage}>
              Are you sure you want to log out?
            </Text>
            <View style={styles.logoutModalActions}>
              <TouchableOpacity
                style={[styles.logoutModalButton, styles.logoutCancelButton]}
                onPress={() => setLogoutModalVisible(false)}
                disabled={loggingOut}
              >
                <Text style={styles.logoutCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.logoutModalButton, styles.logoutConfirmButton]}
                onPress={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <Text style={styles.logoutConfirmText}>Log Out</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) setDeleteModalVisible(false);
        }}
      >
        <View style={styles.logoutModalOverlay}>
          <View style={styles.deleteModalCard}>
            <AntDesign
              name="delete"
              size={35}
              color="#FF4444"
              style={{ marginBottom: 12 }}
            />

            <Text style={styles.deleteModalTitle}>Delete Account?</Text>

            <Text style={styles.deleteModalMessage}>
              Are you sure you want to delete your account? This action cannot
              be undone. All your account data may be permanently deleted.
            </Text>

            <View style={styles.logoutModalActions}>
              <TouchableOpacity
                style={[styles.logoutModalButton, styles.logoutCancelButton]}
                onPress={() => setDeleteModalVisible(false)}
                disabled={deleting}
              >
                <Text style={styles.logoutCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.logoutModalButton, styles.deleteConfirmButton]}
                onPress={confirmDeleteAccount}
                disabled={deleting}
              >
                {deleting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.deleteConfirmText}>Delete</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={photoModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoModalVisible(false)}
      >
        <View style={styles.logoutModalOverlay}>
          <View style={styles.photoModalCard}>
            <Ionicons
              name="camera-outline"
              size={40}
              color="#32CD32"
              style={{ marginBottom: 12 }}
            />

            <Text style={styles.photoModalTitle}>Change Profile Photo</Text>

            <Text style={styles.photoModalMessage}>
              Choose how you want to update your profile picture.
            </Text>

            {/* Take Photo */}
            <TouchableOpacity
              style={styles.photoOptionButton}
              onPress={() => {
                setPhotoModalVisible(false);
                pickImage("camera");
              }}
              disabled={uploading}
            >
              <Ionicons name="camera" size={22} color="#32CD32" />
              <Text style={styles.photoOptionText}>Take Photo</Text>
            </TouchableOpacity>

            {/* Choose from Gallery */}
            <TouchableOpacity
              style={styles.photoOptionButton}
              onPress={() => {
                setPhotoModalVisible(false);
                pickImage("library");
              }}
              disabled={uploading}
            >
              <Ionicons name="images" size={22} color="#32CD32" />
              <Text style={styles.photoOptionText}>Choose from Gallery</Text>
            </TouchableOpacity>

            {/* Cancel */}
            <TouchableOpacity
              style={styles.photoCancelButton}
              onPress={() => setPhotoModalVisible(false)}
              disabled={uploading}
            >
              <Text style={styles.photoCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default ProfileScreen;
