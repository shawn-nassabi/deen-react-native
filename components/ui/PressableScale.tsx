/**
 * PressableScale — Pressable with a soft spring "press-in" animation.
 *
 * Shrinks slightly and dims on press-in, then springs back on release, so
 * taps feel physical instead of abrupt. Also draws a visible focus ring when
 * focused from a keyboard (web / hardware keyboard), and respects the
 * system "Reduce Motion" setting through Reanimated's defaults.
 */

import React, { useState } from "react";
import {
  Pressable,
  type GestureResponderEvent,
  type NativeSyntheticEvent,
  type PressableProps,
  type StyleProp,
  type TargetedEvent,
  type View,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { HomeColors } from "@/constants/homeDesign";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const PRESS_SPRING = { damping: 18, stiffness: 340, mass: 0.6 };
const RELEASE_SPRING = { damping: 14, stiffness: 260, mass: 0.7 };

export interface PressableScaleProps extends Omit<PressableProps, "style"> {
  style?: StyleProp<ViewStyle>;
  /** Scale while pressed. Use ~0.97 for large cards, ~0.92 for small icons. */
  scaleTo?: number;
  /** Opacity while pressed. */
  pressedOpacity?: number;
  /** Extra style applied while keyboard-focused (defaults to a blue ring). */
  focusStyle?: StyleProp<ViewStyle>;
  ref?: React.Ref<View>;
}

export default function PressableScale({
  style,
  scaleTo = 0.96,
  pressedOpacity = 0.88,
  focusStyle,
  disabled,
  onPressIn,
  onPressOut,
  onFocus,
  onBlur,
  ref,
  ...rest
}: PressableScaleProps) {
  const progress = useSharedValue(0);
  const [isFocused, setIsFocused] = useState(false);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - scaleTo) * progress.value }],
    opacity: 1 - (1 - pressedOpacity) * progress.value,
  }));

  const handlePressIn = (event: GestureResponderEvent) => {
    if (!disabled) progress.value = withSpring(1, PRESS_SPRING);
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    progress.value = withSpring(0, RELEASE_SPRING);
    onPressOut?.(event);
  };

  const handleFocus = (event: NativeSyntheticEvent<TargetedEvent>) => {
    setIsFocused(true);
    onFocus?.(event);
  };

  const handleBlur = (event: NativeSyntheticEvent<TargetedEvent>) => {
    setIsFocused(false);
    progress.value = withTiming(0, { duration: 120 });
    onBlur?.(event);
  };

  return (
    <AnimatedPressable
      ref={ref}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onFocus={handleFocus}
      onBlur={handleBlur}
      style={[
        style,
        animatedStyle,
        isFocused && [defaultFocusStyle, focusStyle],
      ]}
      {...rest}
    />
  );
}

const defaultFocusStyle: ViewStyle = {
  outlineColor: HomeColors.focus,
  outlineWidth: 2,
  outlineOffset: 2,
  outlineStyle: "solid",
} as ViewStyle;
