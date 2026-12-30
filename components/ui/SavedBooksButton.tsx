/**
 * Small round bookmark button that opens the person's saved references.
 * Shows a count badge once something is saved. The sheet lists each saved
 * reference with the same expandable card used in Library results, so it
 * can be read, copied, asked about or unsaved in place.
 */

import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import ReferenceItem from "@/components/references/ReferenceItem";
import PressableScale from "@/components/ui/PressableScale";
import { DeenType as T } from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { useSavedReferences } from "@/utils/savedReferences";
import { startTextAlign } from "@/utils/textAlign";

interface SavedBooksButtonProps {
  /** Called after "Ask about this" closes the sheet (e.g. to close a drawer too). */
  onAskAbout?: () => void;
}

export default function SavedBooksButton({ onAskAbout }: SavedBooksButtonProps = {}) {
  const t = useDeenTheme();
  const { t: translate } = useTranslation();
  const { isRTL } = useLanguagePreference();
  const insets = useSafeAreaInsets();
  const saved = useSavedReferences();
  const [open, setOpen] = useState(false);
  const count = saved.length;

  return (
    <View>
      <PressableScale
        onPress={() => setOpen(true)}
        scaleTo={0.9}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={translate("saved.openLabel", { total: count })}
        style={[
          styles.button,
          {
            backgroundColor: t.scheme === "dark" ? t.surfaceRaised : "#FFFFFF",
            shadowOpacity: t.scheme === "dark" ? 0 : 0.08,
          },
        ]}
      >
        <Ionicons name={count > 0 ? "bookmark" : "bookmark-outline"} size={19} color={t.text} />
        {count > 0 && (
          <Animated.View
            key={count}
            entering={FadeIn.duration(180)}
            style={[styles.badge, { backgroundColor: t.accent }]}
          >
            <Text style={[styles.badgeText, { color: t.accentText }]}>{count > 99 ? "99+" : count}</Text>
          </Animated.View>
        )}
      </PressableScale>

      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setOpen(false)}
      >
        <View style={[styles.sheet, { backgroundColor: t.bg, paddingBottom: insets.bottom }]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: t.heading }]} accessibilityRole="header">
              {translate("saved.title")}
            </Text>
            <Pressable
              onPress={() => setOpen(false)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={translate("saved.closeLabel")}
              style={[styles.close, { backgroundColor: t.surfaceRaised }]}
            >
              <Ionicons name="close" size={20} color={t.text} />
            </Pressable>
          </View>

          {count === 0 ? (
            <Animated.View entering={FadeInDown.duration(300)} style={styles.empty}>
              <View style={[styles.emptyIcon, { backgroundColor: t.accentSoft }]}>
                <Ionicons name="bookmark-outline" size={26} color={t.accent} />
              </View>
              <Text style={[styles.emptyTitle, { color: t.text }]}>{translate("saved.emptyTitle")}</Text>
              <Text style={[styles.emptyBody, { color: t.textSecondary }]}>
                {translate("saved.emptyBody")}
              </Text>
            </Animated.View>
          ) : (
            <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
              <Text
                style={[styles.count, { color: t.textSecondary, textAlign: startTextAlign(isRTL) }]}
              >
                {translate("library.referencesFound", { count })}
              </Text>
              {saved.map((item, i) => (
                <View key={item.id} style={styles.item}>
                  <ReferenceItem
                    reference={item.reference}
                    type={item.sect}
                    animationDelay={Math.min(i, 6) * 60}
                    onAskAbout={() => {
                      setOpen(false);
                      onAskAbout?.();
                    }}
                  />
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
  },
  badge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontSize: 11.5, fontWeight: "700" },
  sheet: { flex: 1 },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
  },
  sheetTitle: { ...T.display, fontSize: 28, lineHeight: 33 },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  list: { paddingHorizontal: 20, paddingBottom: 32 },
  count: { ...T.meta, marginBottom: 10 },
  item: { marginBottom: 10 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40, paddingBottom: 80 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: { ...T.cardTitle },
  emptyBody: { ...T.body, fontSize: 15, textAlign: "center", marginTop: 6 },
});
