/**
 * Onboarding Step 1 — Inline sign-up / sign-in toggle.
 * Reuses useAuth().signUp and signIn. No route change.
 * On needsConfirmation, shows an email-confirmation holding screen
 * with a "Continue anyway" button to advance the pager.
 */

import React, { useRef, useState } from "react";
import {
  StyleSheet,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/hooks/useAuth";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { useTranslation } from "react-i18next";

// ---- Types ----

interface AuthStepProps {
  onAuthenticated: () => void;
  accentColor: string;
  textColor: string;
  mutedColor: string;
  panelColor: string;
  borderColor: string;
  bgColor: string;
}

type Mode = "signup" | "signin";

const webInputFocusReset = Platform.select({
  web: {
    outlineStyle: "none",
    outlineWidth: 0,
    boxShadow: "none",
  },
  default: {},
}) as Record<string, unknown>;

// ---- Component ----

export default function AuthStep({
  onAuthenticated,
  accentColor,
  textColor,
  mutedColor,
  panelColor,
  borderColor,
  bgColor,
}: AuthStepProps) {
  const { signIn, signUp } = useAuth();
  const { isDesktop, formMaxWidth } = useResponsiveLayout();
  const { t } = useTranslation();
  const { isRTL } = useLanguagePreference();
  const inputAlign = isRTL ? "right" : "left";
  const [mode, setMode] = useState<Mode>("signup");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const handleSubmit = async () => {
    if (mode === "signup" && !displayName.trim()) {
      setError(t("auth.displayNameRequired"));
      return;
    }
    if (!email.trim() || !password) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "signup") {
        const result = await signUp(email.trim(), password, displayName.trim());
        if (result.needsConfirmation) {
          setNeedsConfirmation(true);
        } else {
          onAuthenticated();
        }
      } else {
        await signIn(email.trim(), password);
        onAuthenticated();
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes("already registered") || msg.includes("already exists")) {
        setError(t("onboarding.account.alreadyRegistered"));
      } else if (msg.includes("Invalid login credentials") || msg.includes("invalid_credentials")) {
        setError(t("auth.errorInvalidCredentials"));
      } else if (/not confirmed/i.test(msg)) {
        setError(t("auth.errorEmailNotConfirmed"));
      } else if (/weak|Password should be/i.test(msg)) {
        setError(t("auth.errorWeakPassword"));
      } else if (/invalid.*email|email.*invalid|validate email/i.test(msg)) {
        setError(t("auth.errorInvalidEmail"));
      } else {
        console.warn("⚠️ Onboarding sign-in failed:", msg);
        setError(t("auth.errorNetwork"));
      }
    } finally {
      setBusy(false);
    }
  };

  if (needsConfirmation) {
    return (
      <View style={styles.container}>
        <Animated.View entering={FadeInDown.duration(400)} style={styles.confirmationWrap}>
          <Ionicons name="mail-outline" size={56} color={accentColor} />
          <ThemedText style={[styles.title, { color: textColor }]}>{t("auth.checkEmail")}</ThemedText>
          <ThemedText style={[styles.confirmBody, { color: mutedColor }]}>
            {t("onboarding.account.confirmSent")}{"\n"}
            <ThemedText style={[styles.confirmEmail, { color: textColor }]}>{email}</ThemedText>
            {"\n\n"}
            {t("onboarding.account.confirmNext")}
          </ThemedText>
          <TouchableOpacity
            style={[styles.button, { backgroundColor: accentColor, paddingHorizontal: 32 }]}
            onPress={() => {
              setNeedsConfirmation(false);
              setMode("signin");
              setPassword("");
            }}
            activeOpacity={0.8}
          >
            <ThemedText style={styles.buttonText}>{t("auth.backToSignIn")}</ThemedText>
          </TouchableOpacity>
        </Animated.View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          isDesktop && { maxWidth: formMaxWidth, alignSelf: "center", width: "100%" },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View entering={FadeInDown.delay(60).duration(400)}>
          <ThemedText style={[styles.title, { color: textColor }]}>
            {mode === "signup" ? t("onboarding.account.createTitle") : t("onboarding.account.signInTitle")}
          </ThemedText>
          <ThemedText style={[styles.subtitle, { color: mutedColor }]}>
            {mode === "signup"
              ? t("onboarding.account.createSubtitle")
              : t("onboarding.account.signInSubtitle")}
          </ThemedText>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(140).duration(400)} style={styles.form}>
          {/* Display name (signup only) */}
          {mode === "signup" && (
            <View style={[styles.inputWrap, { backgroundColor: panelColor, borderColor }]}>
              <Ionicons name="person-outline" size={18} color={mutedColor} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, webInputFocusReset, { color: textColor, textAlign: inputAlign }]}
                placeholder={t("auth.displayName")}
                placeholderTextColor={mutedColor}
                autoCapitalize="words"
                autoCorrect={false}
                value={displayName}
                onChangeText={setDisplayName}
                editable={!busy}
                returnKeyType="next"
                onSubmitEditing={() => emailRef.current?.focus()}
              />
            </View>
          )}

          {/* Email */}
          <View style={[styles.inputWrap, { backgroundColor: panelColor, borderColor }]}>
            <Ionicons name="mail-outline" size={18} color={mutedColor} style={styles.inputIcon} />
            <TextInput
              ref={emailRef}
              style={[styles.input, webInputFocusReset, { color: textColor, textAlign: inputAlign }]}
              placeholder={t("auth.email")}
              placeholderTextColor={mutedColor}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              editable={!busy}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
          </View>

          {/* Password */}
          <View style={[styles.inputWrap, { backgroundColor: panelColor, borderColor }]}>
            <Ionicons name="lock-closed-outline" size={18} color={mutedColor} style={styles.inputIcon} />
            <TextInput
              ref={passwordRef}
              style={[styles.input, webInputFocusReset, { color: textColor, textAlign: inputAlign }]}
              placeholder={t("auth.password")}
              placeholderTextColor={mutedColor}
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
              editable={!busy}
              onSubmitEditing={handleSubmit}
              returnKeyType="go"
            />
            <TouchableOpacity
              onPress={() => setShowPassword((v) => !v)}
              style={styles.eyeButton}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={20}
                color={mutedColor}
              />
            </TouchableOpacity>
          </View>

          {/* Error */}
          {error ? (
            <View style={[styles.errorBox, { backgroundColor: "#ff4d4d22", borderColor: "#ff4d4d44" }]}>
              <ThemedText style={styles.errorText}>{error}</ThemedText>
            </View>
          ) : null}

          {/* Submit */}
          <TouchableOpacity
            style={[
              styles.button,
              { backgroundColor: accentColor, opacity: busy ? 0.7 : 1 },
            ]}
            onPress={handleSubmit}
            activeOpacity={0.8}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <ThemedText style={styles.buttonText}>
                {mode === "signup" ? t("onboarding.account.createButton") : t("auth.signIn")}
              </ThemedText>
            )}
          </TouchableOpacity>
        </Animated.View>

        {/* Mode toggle */}
        <Animated.View entering={FadeInDown.delay(220).duration(400)} style={styles.toggleWrap}>
          <ThemedText style={[styles.toggleLabel, { color: mutedColor }]}>
            {mode === "signup" ? t("onboarding.account.haveAccount") : t("onboarding.account.newToDeen")}
          </ThemedText>
          <TouchableOpacity
            onPress={() => {
              setMode(mode === "signup" ? "signin" : "signup");
              setError(null);
              setDisplayName("");
            }}
          >
            <ThemedText style={[styles.toggleLink, { color: accentColor }]}>
              {mode === "signup" ? t("onboarding.account.signInInstead") : t("onboarding.account.createLink")}
            </ThemedText>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 28,
    paddingBottom: 16,
    gap: 24,
    flexGrow: 1,
    justifyContent: "center",
  },
  title: {
    fontSize: 26,
    lineHeight: 34,
    fontFamily: "Montserrat_700Bold",
    marginBottom: 6,
    paddingTop: 4,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: "Montserrat_400Regular",
    lineHeight: 22,
  },
  form: {
    gap: 14,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Montserrat_400Regular",
  },
  eyeButton: {
    padding: 4,
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Montserrat_400Regular",
    color: "#ff6b6b",
  },
  button: {
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Montserrat_600SemiBold",
  },
  toggleWrap: {
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    flexWrap: "wrap",
  },
  toggleLabel: {
    fontSize: 14,
    fontFamily: "Montserrat_400Regular",
  },
  toggleLink: {
    fontSize: 14,
    fontFamily: "Montserrat_600SemiBold",
  },
  confirmationWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 20,
  },
  confirmBody: {
    fontSize: 15,
    fontFamily: "Montserrat_400Regular",
    lineHeight: 24,
    textAlign: "center",
  },
  confirmEmail: {
    fontFamily: "Montserrat_600SemiBold",
  },
});
