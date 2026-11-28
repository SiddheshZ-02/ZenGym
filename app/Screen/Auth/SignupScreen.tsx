import { createThemedStyles } from "@/constants/responsive";
import { useScreenGuard } from "@/services/screenCaptureGuard";
import { useAuthStore } from "@/store/authStore";
import { showToast } from "@/utils/toast";
import {
  passwordSchema,
  validateEmail,
  validateSignUpFields,
} from "@/utils/validation";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function RequirementRow({ label, ok }: { label: string; ok: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Ionicons
        name={ok ? "checkmark-circle" : "ellipse-outline"}
        size={14}
        color={ok ? "#32CD32" : "#666"}
      />
      <Text
        style={{
          fontSize: 12,
          color: ok ? "#32CD32" : "#888",
        }}
      >
        {label}
      </Text>
    </View>
  );
}

const useStyles = createThemedStyles((_, responsive) => {
  const {
    spacing,
    radius,
    fontSizes,
    ms,
    wp,
    containerMaxWidth,
    isSmallPhone,
  } = responsive;

  const logoSize = isSmallPhone ? wp(84) : wp(100);

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "#1a1a1a",
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: "center",
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.xl,
    },
    content: {
      width: "100%",
      maxWidth: containerMaxWidth ?? 440,
      alignSelf: "center",
    },
    logo: {
      width: logoSize,
      height: logoSize,
      alignSelf: "center",
      marginBottom: spacing.md,
    },
    title: {
      fontSize: fontSizes.xxl,
      fontWeight: "bold",
      color: "#fff",
      textAlign: "center",
      marginBottom: spacing.xs,
    },
    subtitle: {
      fontSize: fontSizes.md,
      color: "#888",
      textAlign: "center",
      marginBottom: spacing.xl,
    },
    input: {
      backgroundColor: "#2d2d2d",
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: ms(14),
      marginBottom: spacing.md,
      color: "#fff",
      fontSize: fontSizes.md,
    },
    inputError: {
      borderWidth: 1.5,
      borderColor: "#FF4444",
      marginBottom: spacing.xs,
    },
    fieldError: {
      color: "#FF6B6B",
      fontSize: fontSizes.sm,
      marginBottom: spacing.md,
      paddingHorizontal: spacing.xs,
    },
    requirementsBox: {
      marginBottom: spacing.md,
      paddingHorizontal: spacing.sm,
      gap: 4,
    },
    passwordContainer: {
      flexDirection: "row",
      backgroundColor: "#2d2d2d",
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: ms(14),
      marginBottom: spacing.md,
      alignItems: "center",
    },
    passwordInput: {
      flex: 1,
      color: "#fff",
      fontSize: fontSizes.md,
      paddingVertical: 0,
      paddingHorizontal: 0,
    },
    eyeButton: {
      marginLeft: spacing.sm,
    },
    button: {
      backgroundColor: "#32CD32",
      borderRadius: radius.md,
      paddingVertical: ms(18),
      alignItems: "center",
      marginTop: spacing.xs,
    },
    buttonText: {
      color: "#fff",
      fontSize: fontSizes.lg,
      fontWeight: "600",
    },
    googleButton: {
      backgroundColor: "#fff",
      borderRadius: radius.md,
      paddingVertical: ms(18),
      alignItems: "center",
      marginTop: spacing.md,
      flexDirection: "row",
      justifyContent: "center",
    },
    googleButtonText: {
      color: "#333",
      fontSize: fontSizes.lg,
      fontWeight: "600",
      marginLeft: spacing.sm,
    },
    dividerContainer: {
      flexDirection: "row",
      alignItems: "center",
      marginVertical: spacing.md,
    },
    divider: {
      flex: 1,
      height: 1,
      backgroundColor: "#333",
    },
    dividerText: {
      color: "#888",
      marginHorizontal: spacing.md,
      fontSize: fontSizes.sm,
    },
    loginContainer: {
      flexDirection: "row",
      justifyContent: "center",
      marginTop: spacing.lg,
      flexWrap: "wrap",
    },
    loginText: {
      color: "#888",
      fontSize: fontSizes.md,
    },
    loginLink: {
      color: "#32CD32",
      fontSize: fontSizes.md,
      fontWeight: "600",
    },
  });
});

export default function SignupScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const router = useRouter();
  const { signUp, signInWithGoogle, loading } = useAuthStore();
  const styles = useStyles();
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);

  useScreenGuard({
    preventCapture: true,
    onCaptureDetected: () => {
      showToast(
        "warning",
        "Content is private — screenshot / recording blocked.",
      );
    },
  });

  const emailError = useMemo(() => {
    if (!emailTouched) return undefined;
    const res = validateEmail(email);
    return res.valid ? undefined : res.message;
  }, [email, emailTouched]);

  const passwordRequirements = useMemo(() => {
    const parse = passwordSchema.safeParse(password);
    const issues = parse.success
      ? []
      : parse.error.issues.map((i) => i.message);
    const hasLength = password.length >= 6;
    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasNumber = /\d/.test(password);
    const hasSpecial = /[^A-Za-z0-9]/.test(password);
    return {
      issues: passwordTouched ? issues : [],
      hasLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSpecial,
    };
  }, [password, passwordTouched]);

  const handleSignup = useCallback(async () => {
    const fieldCheck = validateSignUpFields(email, password, confirmPassword);
    if (!fieldCheck.valid) {
      showToast("error", fieldCheck.message ?? "Please check your inputs");
      setEmailTouched(true);
      setPasswordTouched(true);
      return;
    }

    const { error } = await signUp(email.trim(), password);
    if (!error) {
      showToast("success", "Account created successfully!");
      router.replace("/Screen/Auth/LoginScreen");
    } else {
      showToast("error", error.message);
    }
  }, [email, password, confirmPassword, signUp, router]);

  const handleGoogleSignIn = useCallback(async () => {
    const { error } = await signInWithGoogle();
    if (!error) {
      showToast("success", "Signed up with Google successfully!");
      router.replace("/TabNavigation/HomeScreen");
    } else {
      showToast("error", error.message);
    }
  }, [signInWithGoogle, router]);

  const toggleShowPassword = useCallback(() => {
    setShowPassword((prev) => !prev);
  }, []);

  const toggleShowConfirmPassword = useCallback(() => {
    setShowConfirmPassword((prev) => !prev);
  }, []);

  const onEmailBlur = useCallback(() => setEmailTouched(true), []);
  const onPasswordBlur = useCallback(() => setPasswordTouched(true), []);
  const onNavigateToLogin = useCallback(() => {
    router.replace("/Screen/Auth/LoginScreen");
  }, [router]);

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.content}>
            <Image
              source={require("@assets/images/ZG.png")}
              style={styles.logo}
            />
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join ZenGym today</Text>

            <TextInput
              style={[styles.input, emailError ? styles.inputError : null]}
              placeholder="Email"
              value={email}
              onChangeText={setEmail}
              onBlur={onEmailBlur}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholderTextColor="#888"
              textContentType="emailAddress"
              autoComplete="email"
            />
            {emailError ? (
              <Text style={styles.fieldError}>{emailError}</Text>
            ) : null}

            <View
              style={[
                styles.passwordContainer,
                passwordRequirements.issues.length > 0
                  ? styles.inputError
                  : null,
              ]}
            >
              <TextInput
                style={styles.passwordInput}
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                onFocus={() => setIsPasswordFocused(true)}
                onBlur={() => {
                  setIsPasswordFocused(false);
                  onPasswordBlur();
                }}
                secureTextEntry={!showPassword}
                placeholderTextColor="#888"
                textContentType="newPassword"
                autoComplete="password-new"
              />
              <TouchableOpacity
                onPress={toggleShowPassword}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showPassword ? "eye-off" : "eye"}
                  size={24}
                  color="#888"
                />
              </TouchableOpacity>
            </View>
            {isPasswordFocused && (
              <View style={styles.requirementsBox}>
                <RequirementRow
                  label="At least 6 characters"
                  ok={passwordRequirements.hasLength}
                />

                <RequirementRow
                  label="Uppercase letter"
                  ok={passwordRequirements.hasUpper}
                />

                <RequirementRow
                  label="Lowercase letter"
                  ok={passwordRequirements.hasLower}
                />

                <RequirementRow
                  label="Number"
                  ok={passwordRequirements.hasNumber}
                />

                <RequirementRow
                  label="Special character"
                  ok={passwordRequirements.hasSpecial}
                />
              </View>
            )}

            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Confirm Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPassword}
                placeholderTextColor="#888"
                textContentType="newPassword"
                autoComplete="password-new"
                returnKeyType="done"
                onSubmitEditing={handleSignup}
              />
              <TouchableOpacity
                onPress={toggleShowConfirmPassword}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showConfirmPassword ? "eye-off" : "eye"}
                  size={24}
                  color="#888"
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.button}
              onPress={handleSignup}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#32CD32" />
              ) : (
                <Text style={styles.buttonText}>Sign Up</Text>
              )}
            </TouchableOpacity>

            <View style={styles.dividerContainer}>
              <View style={styles.divider} />
              <Text style={styles.dividerText}>or continue with</Text>
              <View style={styles.divider} />
            </View>

            <TouchableOpacity
              style={styles.googleButton}
              onPress={handleGoogleSignIn}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#13c516ff" />
              ) : (
                <>
                  <Ionicons name="logo-google" size={24} color="#13c516ff" />
                  <Text style={styles.googleButtonText}>
                    Sign Up with Google
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.loginContainer}>
              <Text style={styles.loginText}>Already have an account?</Text>
              <TouchableOpacity onPress={onNavigateToLogin} activeOpacity={0.7}>
                <Text style={styles.loginLink}> Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
