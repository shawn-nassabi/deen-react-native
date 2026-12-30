import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";

const LOGO_GREEN = "#5bc1a1";

interface DeenWordmarkProps {
  /** Height of the diamond mark in points; the text scales with it. */
  size?: number;
  /** Wordmark colour; defaults to the brand green. */
  color?: string;
}

/** Horizontal Deen logo: diamond mark + "deen" wordmark. */
export default function DeenWordmark({ size = 58, color = LOGO_GREEN }: DeenWordmarkProps) {
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Deen"
    >
      <Image
        source={require("@/assets/images/deen-logo-icon.png")}
        style={{ width: size, height: size, tintColor: color === LOGO_GREEN ? undefined : color }}
        resizeMode="contain"
      />
      <Text
        style={[
          styles.text,
          { color, fontSize: Math.round(size * 0.5), marginLeft: Math.round(size * 0.14) },
        ]}
        allowFontScaling={false}
      >
        deen
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  text: {
    color: LOGO_GREEN,
    fontFamily: "Montserrat_400Regular",
    letterSpacing: 0.2,
    marginTop: -2,
  },
});
