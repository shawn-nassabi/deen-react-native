// Import polyfills first for streaming support
import "@/utils/polyfills";
// Initialise i18next — runs synchronously before any JSX renders
import "@/i18n/index";

import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
} from "@react-navigation/native";
import {
  Lora_400Regular_Italic,
  Lora_500Medium_Italic,
} from "@expo-google-fonts/lora";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from "@expo-google-fonts/montserrat";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef, useState } from "react";
import { I18nManager, Platform } from "react-native";

// Must run before any React rendering begins so forceRTL() calls take effect.
// Idempotent — safe to call unconditionally at module load time.
I18nManager.allowRTL(true);

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  DEFAULT_LANGUAGE_CODE,
  getLanguageConfig,
} from "@/utils/languageConfig";
import type { LanguageCode } from "@/utils/languageConfig";
import { STORAGE_KEYS } from "@/utils/constants";

import {
  ThemeProvider,
  useThemePreference,
} from "@/hooks/use-theme-preference";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { LanguageProvider } from "@/hooks/use-language-preference";

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync().catch(() => {});

export const unstable_settings = {
  anchor: "(tabs)",
};

function RootNavigator() {
  const { colorScheme } = useThemePreference();
  const { status, onboardingCompleted, personalizationCompleted } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const splashHidden = useRef(false);

  // Hide the native splash only after auth + onboarding flags have resolved
  // AND the router has landed on the correct route. Prevents a flash of the
  // default anchor route ("(tabs)") before the onboarding/login redirect fires.
  // Guarded by a ref so hideAsync runs exactly once — re-invoking it after a
  // modal presentation routes the call to a VC that doesn't own the splash
  // screen and rejects with "No native splash screen registered...".
  useEffect(() => {
    if (splashHidden.current) return;

    // Web skips onboarding entirely — treat as completed regardless of storage
    const isWeb = Platform.OS === "web";
    const effectiveOnboardingCompleted = isWeb ? true : onboardingCompleted;

    if (status === "loading" || effectiveOnboardingCompleted === null) return;
    if (status === "signedIn" && personalizationCompleted === null) return;

    const seg0 = (segments as string[])?.[0];
    const isOnAuthScreen =
      seg0 === "login" ||
      seg0 === "signup" ||
      seg0 === "forgot-password" ||
      seg0 === "reset-password";
    const isPublicWebHomeShell =
      isWeb && (seg0 === "(tabs)" || seg0 === undefined);

    let atCorrectRoute = false;
    if (isPublicWebHomeShell) {
      atCorrectRoute = true;
    } else if (!effectiveOnboardingCompleted) {
      atCorrectRoute = seg0 === "onboarding";
    } else if (status !== "signedIn") {
      atCorrectRoute = isOnAuthScreen;
    } else if (personalizationCompleted === false) {
      atCorrectRoute = seg0 === "personalize";
    } else {
      atCorrectRoute = seg0 === "(tabs)" || seg0 === undefined;
    }

    if (atCorrectRoute) {
      splashHidden.current = true;
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [status, onboardingCompleted, personalizationCompleted, segments]);

  useEffect(() => {
    // Wait until both auth and onboarding flag are resolved before routing.
    // For signed-in users, also wait for the personalization check to resolve.

    // Web skips onboarding entirely — treat as completed regardless of storage
    const isWeb = Platform.OS === "web";
    const effectiveOnboardingCompleted = isWeb ? true : onboardingCompleted;

    if (status === "loading" || effectiveOnboardingCompleted === null) return;
    if (status === "signedIn" && personalizationCompleted === null) return;

    // Cast to string[] — Expo Router's typed segments don't include newly added
    // routes until the dev server regenerates .expo/types/router.d.ts.
    const seg0 = (segments as string[])?.[0];

    const isOnAuthScreen =
      seg0 === "login" ||
      seg0 === "signup" ||
      seg0 === "forgot-password" ||
      seg0 === "reset-password";
    const isOnOnboarding = seg0 === "onboarding";
    const isOnPersonalize = seg0 === "personalize";
    const isPublicWebHomeShell =
      isWeb && (seg0 === "(tabs)" || seg0 === undefined);

    if (isPublicWebHomeShell && status !== "signedIn") {
      return;
    }

    if (!effectiveOnboardingCompleted && !isOnOnboarding) {
      // First install (mobile only) — gate through onboarding
      router.replace("/onboarding" as never);
    } else if (
      effectiveOnboardingCompleted &&
      status === "signedIn" &&
      personalizationCompleted === false &&
      !isOnPersonalize
    ) {
      // Signed-in returning user who hasn't personalized yet (new device or pre-feature)
      router.replace("/personalize" as never);
    } else if (
      effectiveOnboardingCompleted &&
      status !== "signedIn" &&
      !isOnAuthScreen &&
      // On web, also redirect away from /onboarding; on mobile, user may be mid-flow
      (isWeb || !isOnOnboarding)
    ) {
      router.replace("/login");
    } else if (
      effectiveOnboardingCompleted &&
      status === "signedIn" &&
      personalizationCompleted !== false &&
      (isOnAuthScreen || isOnOnboarding || isOnPersonalize) &&
      seg0 !== "reset-password"
    ) {
      router.replace("/(tabs)");
    }
  }, [status, onboardingCompleted, personalizationCompleted, segments, router]);

  return (
    <NavigationThemeProvider
      value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
    >
      <Stack>
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="personalize" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="signup" options={{ headerShown: false }} />
        <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
        <Stack.Screen name="reset-password" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="settings"
          options={{ presentation: "modal", headerShown: false }}
        />
        <Stack.Screen
          name="feedback"
          options={{ presentation: "modal", title: "Feedback" }}
        />
        <Stack.Screen
          name="vision"
          options={{ presentation: "modal", headerShown: false }}
        />
      </Stack>
      {/* Follow the app's theme, not the phone's: "auto" gave white text on
          light screens when the phone is dark and the app is light. */}
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Lora_400Regular_Italic,
    Lora_500Medium_Italic,
  });
  const [rtlReady, setRtlReady] = useState(false);

  // Apply correct RTL direction from stored language before first render so
  // the layout direction matches the app language on every cold start.
  useEffect(() => {
    async function applyStoredRTL() {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEYS.APP_LANGUAGE);
        const code = (stored ?? DEFAULT_LANGUAGE_CODE) as LanguageCode;
        const config = getLanguageConfig(code);
        // Only flip if the native direction doesn't already match. On a true cold
        // start after switching languages, native reads NSUserDefaults / SharedPrefs
        // and initialises the Fabric surface to the correct direction automatically.
        // Calling forceRTL() again with the same value is a no-op in theory but can
        // trigger a redundant layout pass in New Architecture that reverts the direction.
        if (I18nManager.isRTL !== config.rtl) {
          I18nManager.forceRTL(config.rtl);
        }
      } catch {
        if (I18nManager.isRTL) {
          I18nManager.forceRTL(false); // safe default: LTR
        }
      } finally {
        setRtlReady(true);
      }
    }
    applyStoredRTL();
  }, []);

  // Gate on both font load AND RTL init so the app never renders with a
  // mismatched layout direction.
  if ((!loaded && !error) || !rtlReady) {
    return null;
  }

  return (
    <LanguageProvider>
      <ThemeProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}
