/**
 * Daily quiz reminder: one local notification every day at REMINDER_HOUR.
 * Scheduled on the device (no server). Permission is only requested when the
 * person turns the reminder on from the quiz card.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const KEY = "deen:quizReminder:v1";
const REMINDER_ID = "deen-daily-quiz";
export const REMINDER_HOUR = 9;

// Show the banner even if the app happens to be open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function isQuizReminderOn(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === "on";
  } catch {
    return false;
  }
}

/**
 * Turns the reminder on. Returns false if notifications aren't allowed, so
 * the caller can explain how to enable them in Settings.
 */
export async function enableQuizReminder(): Promise<boolean> {
  if (Platform.OS === "web") return false;

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") {
    ({ status } = await Notifications.requestPermissionsAsync());
  }
  if (status !== "granted") return false;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("daily-quiz", {
      name: "Daily quiz",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: {
      title: "Today’s question is ready",
      body: "Take the Deen daily quiz and keep your streak going.",
      data: { url: "/" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: REMINDER_HOUR,
      minute: 0,
      channelId: "daily-quiz",
    },
  });
  await AsyncStorage.setItem(KEY, "on");
  return true;
}

export async function disableQuizReminder(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});
  await AsyncStorage.setItem(KEY, "off");
}
