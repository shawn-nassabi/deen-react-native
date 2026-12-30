import { StyleSheet, Text, type TextProps } from 'react-native';

import { useLanguagePreference } from '@/hooks/use-language-preference';
import { useThemeColor } from '@/hooks/use-theme-color';
import { startTextAlign } from '@/utils/textAlign';
import { ARABIC_SAFE_TEXT, containsArabicScript } from '@/utils/textScript';

export type ThemedTextProps = TextProps & {
  lightColor?: string;
  darkColor?: string;
  type?: 'default' | 'title' | 'defaultSemiBold' | 'subtitle' | 'link';
};

export function ThemedText({
  style,
  lightColor,
  darkColor,
  type = 'default',
  ...rest
}: ThemedTextProps) {
  const color = useThemeColor({ light: lightColor, dark: darkColor }, 'text');
  const { isRTL } = useLanguagePreference();

  return (
    <Text
      style={[
        { color },
        // The default alignment follows the phone's language, not the app's.
        isRTL ? { textAlign: startTextAlign(isRTL) } : undefined,
        type === 'default' ? styles.default : undefined,
        type === 'title' ? styles.title : undefined,
        type === 'defaultSemiBold' ? styles.defaultSemiBold : undefined,
        type === 'subtitle' ? styles.subtitle : undefined,
        type === 'link' ? styles.link : undefined,
        style,
        // Letter spacing breaks the joins between Arabic-script letters.
        containsArabicScript(rest.children) ? ARABIC_SAFE_TEXT : undefined,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  default: {
    fontSize: 16,
    lineHeight: 24,
  },
  defaultSemiBold: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '600',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  link: {
    lineHeight: 30,
    fontSize: 16,
    color: '#0a7ea4',
  },
});
