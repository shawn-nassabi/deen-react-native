/**
 * Chat input component
 * Text input with send button and auto-growing functionality (up to 4 lines)
 * ChatGPT-style input field
 */

import React, { useEffect, useRef } from "react";
import {
  View,
  TextInput,
  Pressable,
  StyleSheet,
  Platform,
  type TextStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { useTranslation } from "react-i18next";
import { useLanguagePreference } from "@/hooks/use-language-preference";

interface ChatInputProps {
  value: string;
  onChange: (text: string) => void;
  onSubmit: () => void;
  isLoading: boolean;
  placeholder?: string;
  focusRequest?: number;
}

// Height constants
const MIN_INPUT_HEIGHT = 36;
const MAX_INPUT_HEIGHT = 132; // about six lines, then it scrolls
const webInputFocusReset = Platform.select({
  web: {
    outlineStyle: "none",
    outlineWidth: 0,
    boxShadow: "none",
  } as unknown as TextStyle,
});

export default function ChatInput({
  value,
  onChange,
  onSubmit,
  isLoading,
  placeholder,
  focusRequest = 0,
}: ChatInputProps) {
  const theme = useDeenTheme();
  const { t } = useTranslation();
  const { isRTL } = useLanguagePreference();
  const resolvedPlaceholder = placeholder ?? t("chat.placeholder");
  const inputRef = useRef<TextInput>(null);

  const handleSubmit = () => {
    if (!isLoading && value.trim()) {
      onSubmit();
    }
  };

  const handleKeyPress = (event: any) => {
    if (Platform.OS !== "web") return;
    if (event.key !== "Enter" || event.shiftKey) return;

    event.preventDefault?.();
    handleSubmit();
  };

  const isDisabled = isLoading || !value.trim();

  useEffect(() => {
    if (Platform.OS !== "web" || focusRequest <= 0) return;

    inputRef.current?.focus();
  }, [focusRequest]);

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.field,
          {
            backgroundColor: theme.composer,
            borderColor: theme.borderStrong,
          },
        ]}
      >
        <TextInput
          ref={inputRef}
          style={[
            styles.input,
            webInputFocusReset,
            {
              color: theme.text,
              textAlign: isRTL ? "right" : "left",
            },
          ]}
          placeholder={resolvedPlaceholder}
          placeholderTextColor={theme.textMuted}
          selectionColor={theme.accent}
          keyboardAppearance={theme.scheme}
          value={value}
          onChangeText={onChange}
          multiline
          editable={!isLoading}
          returnKeyType={Platform.OS === "web" ? "send" : "default"}
          enterKeyHint={Platform.OS === "web" ? "send" : undefined}
          blurOnSubmit={false}
          onKeyPress={handleKeyPress}
          textAlignVertical="center"
          accessibilityLabel={t("chat.messageLabel")}
        />
        <Pressable
          style={({ pressed }) => [
            styles.sendButton,
            {
              backgroundColor: isDisabled ? theme.surfaceRaised : theme.accent,
              opacity: pressed ? 0.8 : 1,
              transform: [{ scale: pressed ? 0.94 : 1 }],
            },
          ]}
          onPress={handleSubmit}
          disabled={isDisabled}
          accessibilityRole="button"
          accessibilityLabel={t("chat.send")}
          accessibilityState={{ disabled: isDisabled }}
        >
          <Ionicons
            name="arrow-up"
            size={18}
            color={isDisabled ? theme.textMuted : theme.accentText}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 8,
  },
  field: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.25,
        shadowRadius: 16,
      },
      android: { elevation: 6 },
    }),
  },
  input: {
    flex: 1,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: -0.25,
    minHeight: MIN_INPUT_HEIGHT,
    maxHeight: MAX_INPUT_HEIGHT,
    paddingTop: 8,
    paddingBottom: 8,
    paddingHorizontal: 0,
  },
  sendButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
    marginBottom: 1,
  },
});
