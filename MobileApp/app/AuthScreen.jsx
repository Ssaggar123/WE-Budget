import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  Alert,
  SafeAreaView,
  useWindowDimensions,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { loginUser, registerUser } from "./services/authService";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

// ── Design Tokens (Editorial Light) ───────────────────────────────
const C = {
  bg: "#F8F9FA",
  surface: "#FFFFFF",
  surfaceMuted: "#F1F5F9",
  border: "#E2E8F0",
  borderFocus: "#0F766E",
  primary: "#0F766E",
  primaryLight: "#F0FDFA",
  primaryBorder: "#99F6E4",
  text: "#0F172A",
  textSub: "#475569",
  textMuted: "#94A3B8",
  danger: "#DC2626",
  dangerBg: "#FEF2F2",
  dangerBorder: "#FECACA",
};

// Cross-platform alert (Alert.alert is a no-op on web)
const showAlert = (title, message, buttons) => {
  if (Platform.OS === "web") {
    const text = message ? `${title}\n\n${message}` : title;
    if (buttons && buttons.length > 1) {
      const ok = window.confirm(text);
      const target = ok
        ? buttons.find((b) => b.style !== "cancel")
        : buttons.find((b) => b.style === "cancel");
      if (target && target.onPress) target.onPress();
    } else {
      window.alert(text);
      if (buttons && buttons[0] && buttons[0].onPress) buttons[0].onPress();
    }
  } else {
    Alert.alert(title, message, buttons);
  }
};

// ── Tactile Pressable Button ─────────────────────────────────────
function PressScaleButton({
  children,
  onPress,
  style,
  disabled = false,
  pressScale = 0.97,
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (disabled) return;
    Animated.spring(scale, {
      toValue: pressScale,
      useNativeDriver: USE_NATIVE_DRIVER,
      speed: 45,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: USE_NATIVE_DRIVER,
      speed: 35,
      bounciness: 6,
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        activeOpacity={0.9}
        style={styles.pressableFill}
      >
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Clean Animated Auth Input Field ───────────────────────────────
function AuthField({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  isCompact,
}) {
  const [isFocused, setIsFocused] = useState(false);
  const focusAnim = useRef(new Animated.Value(0)).current;

  const onFocus = () => {
    setIsFocused(true);
    Animated.timing(focusAnim, {
      toValue: 1,
      duration: 180,
      useNativeDriver: false,
    }).start();
  };

  const onBlur = () => {
    setIsFocused(false);
    Animated.timing(focusAnim, {
      toValue: 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  };

  const borderColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [C.border, C.borderFocus],
  });

  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, isFocused && { color: C.primary }]}>
        {label}
      </Text>
      <Animated.View
        style={[
          styles.inputWrap,
          isCompact && { height: 46 },
          { borderColor },
          isFocused && styles.inputWrapFocused,
        ]}
      >
        <TextInput
          style={[styles.input, isCompact && { fontSize: 14 }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={C.textMuted}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType || "default"}
          autoCapitalize="none"
          onFocus={onFocus}
          onBlur={onBlur}
        />
      </Animated.View>
    </View>
  );
}

// ── Main AuthScreen ───────────────────────────────────────────────
export default function AuthScreen({ onAuthSuccess }) {
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isWide = width >= 768;

  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const slideAnim = useRef(new Animated.Value(0)).current;
  const logoAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(logoAnim, {
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
        speed: 22,
        bounciness: 5,
      }),
      Animated.timing(slideAnim, {
        toValue: 1,
        duration: 280,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, []);

  const switchMode = (newMode) => {
    if (newMode === mode) return;
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 130,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(() => {
      setMode(newMode);
      setError(null);
      setName("");
      setEmail("");
      setPassword("");
      setConfirm("");
      slideAnim.setValue(0);
      Animated.spring(slideAnim, {
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
        speed: 26,
        bounciness: 4,
      }).start();
    });
  };

  const validate = () => {
    if (!email || !password) {
      setError("Email and password are required.");
      return false;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Please enter a valid email address.");
      return false;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return false;
    }
    if (mode === "register") {
      if (!name.trim()) {
        setError("Full name is required.");
        return false;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return false;
      }
    }
    return true;
  };

  const handleSubmit = async () => {
    setError(null);
    if (!validate()) return;
    setLoading(true);
    try {
      if (mode === "login") {
        const authData = await loginUser(email.trim(), password);
        const resolvedUsername =
          authData?.user?.username || authData?.username || email.trim();
        await AsyncStorage.setItem("username", resolvedUsername);
        onAuthSuccess();
      } else {
        // Registration succeeded — don't auto-login.
        // Clear any token the register endpoint may have stored, and drop
        // the user back to the login form instead of the app.
        await registerUser(name.trim(), email.trim(), password);
        await AsyncStorage.removeItem("token");
        await AsyncStorage.removeItem("username");
        setMode("login");
        setPassword("");
        setConfirm("");
        setError(null);
        showAlert(
          "Account Created",
          "Your account is ready. Please sign in to continue."
        );
      }
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex1}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            isWide && styles.scrollContentWide,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.container, isWide && styles.containerWide]}>
            {/* Brand Header */}
            <Animated.View
              style={[
                styles.brandWrap,
                {
                  opacity: logoAnim,
                  transform: [
                    {
                      scale: logoAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.94, 1],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View style={styles.brandMark}>
                <Text style={styles.brandMarkText}>WB</Text>
              </View>
              <Text style={[styles.brandTitle, isCompact && { fontSize: 22 }]}>
                WE-Budget
              </Text>
              <Text style={styles.brandSub}>
                Clear monthly planning and expense tracking
              </Text>
            </Animated.View>

            {/* Auth Form Card */}
            <Animated.View
              style={[
                styles.card,
                isCompact && { padding: 18 },
                {
                  opacity: slideAnim,
                  transform: [
                    {
                      translateY: slideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [12, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              {/* Mode Switcher */}
              <View style={styles.tabRow}>
                <TouchableOpacity
                  style={[styles.tab, mode === "login" && styles.tabActive]}
                  onPress={() => switchMode("login")}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.tabText,
                      mode === "login" && styles.tabTextActive,
                    ]}
                  >
                    Sign In
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.tab, mode === "register" && styles.tabActive]}
                  onPress={() => switchMode("register")}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.tabText,
                      mode === "register" && styles.tabTextActive,
                    ]}
                  >
                    Create Account
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.cardTitle, isCompact && { fontSize: 19 }]}>
                {mode === "login" ? "Welcome back" : "Create your account"}
              </Text>
              <Text style={styles.cardSub}>
                {mode === "login"
                  ? "Sign in to manage your budgets and expenses."
                  : "Set up an account to start building monthly plans."}
              </Text>

              <View style={styles.divider} />

              {mode === "register" && (
                <AuthField
                  label="Full Name"
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g., Satpal Singh"
                  isCompact={isCompact}
                />
              )}

              <AuthField
                label="Email Address"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                isCompact={isCompact}
              />

              <AuthField
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Minimum 6 characters"
                secureTextEntry
                isCompact={isCompact}
              />

              {mode === "register" && (
                <AuthField
                  label="Confirm Password"
                  value={confirmPassword}
                  onChangeText={setConfirm}
                  placeholder="Re-enter your password"
                  secureTextEntry
                  isCompact={isCompact}
                />
              )}

              {error ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <PressScaleButton
                onPress={handleSubmit}
                disabled={loading}
                style={styles.submitWrap}
              >
                <View
                  style={[styles.btnPrimary, loading && { opacity: 0.65 }]}
                >
                  {loading ? (
                    <View style={styles.rowCenter}>
                      <ActivityIndicator color="#FFFFFF" size="small" />
                      <Text style={[styles.btnPrimaryText, { marginLeft: 8 }]}>
                        {mode === "login" ? "Signing in..." : "Creating account..."}
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.btnPrimaryText}>
                      {mode === "login" ? "Sign In" : "Create Account"}
                    </Text>
                  )}
                </View>
              </PressScaleButton>

              <TouchableOpacity
                onPress={() =>
                  switchMode(mode === "login" ? "register" : "login")
                }
                style={styles.switchWrap}
                activeOpacity={0.7}
              >
                <Text style={styles.switchText}>
                  {mode === "login"
                    ? "New to WE-Budget? "
                    : "Already have an account? "}
                  <Text style={styles.switchLink}>
                    {mode === "login" ? "Create an account" : "Sign in"}
                  </Text>
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ── Responsive Editorial Light Styles ─────────────────────────────
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: C.bg,
  },
  flex1: {
    flex: 1,
  },
  pressableFill: {
    width: "100%",
  },
  container: {
    width: "100%",
    alignSelf: "center",
  },
  containerWide: {
    maxWidth: 460,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    paddingTop: Platform.OS === "android" ? 36 : 24,
    paddingBottom: 36,
  },
  scrollContentWide: {
    paddingVertical: 48,
  },

  // Brand Header
  brandWrap: {
    alignItems: "center",
    marginBottom: 24,
  },
  brandMark: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: C.primaryLight,
    borderWidth: 1,
    borderColor: C.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  brandMarkText: {
    fontSize: 15,
    fontWeight: "700",
    color: C.primary,
    letterSpacing: 0.5,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: C.text,
    letterSpacing: -0.5,
  },
  brandSub: {
    fontSize: 13,
    color: C.textSub,
    marginTop: 4,
    textAlign: "center",
  },

  // Card Surface
  card: {
    backgroundColor: C.surface,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: C.border,
    ...Platform.select({
      ios: {
        shadowColor: "#0F172A",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 8,
      },
      android: {
        elevation: 1,
      },
      web: {
        boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
      },
    }),
  },

  // Mode Tabs
  tabRow: {
    flexDirection: "row",
    backgroundColor: C.surfaceMuted,
    borderRadius: 10,
    padding: 4,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: C.border,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 8,
  },
  tabActive: {
    backgroundColor: C.surface,
    ...Platform.select({
      ios: {
        shadowColor: "#0F172A",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 3,
      },
      android: {
        elevation: 1,
      },
      web: {
        boxShadow: "0 1px 2px rgba(15, 23, 42, 0.06)",
      },
    }),
  },
  tabText: {
    fontSize: 13,
    fontWeight: "600",
    color: C.textSub,
  },
  tabTextActive: {
    color: C.text,
    fontWeight: "700",
  },

  cardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: C.text,
    letterSpacing: -0.3,
  },
  cardSub: {
    fontSize: 13,
    color: C.textSub,
    marginTop: 4,
    lineHeight: 18,
  },
  divider: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 18,
  },

  // Fields
  fieldWrap: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: C.text,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 50,
  },
  inputWrapFocused: {
    borderColor: C.borderFocus,
    backgroundColor: "#FFFFFF",
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    color: C.text,
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
  },

  // Error & Submit
  errorBox: {
    backgroundColor: C.dangerBg,
    borderWidth: 1,
    borderColor: C.dangerBorder,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    color: C.danger,
    fontSize: 13,
    fontWeight: "600",
  },
  submitWrap: {
    marginTop: 2,
    marginBottom: 14,
  },
  btnPrimary: {
    height: 48,
    borderRadius: 10,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrimaryText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  rowCenter: {
    flexDirection: "row",
    alignItems: "center",
  },

  // Footer Switch Link
  switchWrap: {
    alignItems: "center",
    paddingVertical: 4,
  },
  switchText: {
    fontSize: 13,
    color: C.textSub,
  },
  switchLink: {
    color: C.primary,
    fontWeight: "700",
  },
});