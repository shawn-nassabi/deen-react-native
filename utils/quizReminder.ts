/**
 * Daily quiz reminder: a local notification at noon on days when the question
 * has not been answered yet. Scheduled on the device (no push server), one
 * notification per day, so a single day can be cancelled once it is answered.
 * Permission is only requested when the person turns the reminder on.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import i18n from "@/i18n";
import { localDateString } from "@/utils/localDate";

const KEY = "deen:quizReminder:v1";
const ANSWERED_KEY = "deen:quizAnsweredDate:v1";
const REMINDER_ID = "deen-daily-quiz";
const CHANNEL_ID = "daily-quiz";
export const REMINDER_HOUR = 12;
// Topped up every time the quiz loads. iOS keeps at most 64 pending.
const DAYS_AHEAD = 30;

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

/** Upcoming reminder times, skipping past noons and the answered date. */
export function reminderTimes(now: Date, answeredDate: string | null): Date[] {
  return Array.from(
    { length: DAYS_AHEAD },
    (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, REMINDER_HOUR)
  ).filter((at) => at > now && localDateString(at) !== answeredDate);
}

async function reschedule(): Promise<void> {
  // Also clears the single repeating reminder that earlier builds scheduled.
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    pending
      .filter((n) => n.identifier.startsWith(REMINDER_ID))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
  );
  if (!(await isQuizReminderOn())) return;

  const answeredDate = await AsyncStorage.getItem(ANSWERED_KEY);
  for (const date of reminderTimes(new Date(), answeredDate)) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${REMINDER_ID}-${localDateString(date)}`,
      content: {
        title: i18n.t("homeScreen.reminderTitle"),
        body: i18n.t("homeScreen.reminderBody"),
        data: { url: "/" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: CHANNEL_ID,
      },
    });
  }
}

// One at a time: an overlapping run could bring back a reminder just cancelled.
let queue: Promise<void> = Promise.resolve();
function syncReminders(): Promise<void> {
  if (Platform.OS === "web") return Promise.resolve();
  queue = queue.then(reschedule).catch((error) => {
    console.warn("Quiz reminder: could not schedule", error);
  });
  return queue;
}

/** Records the date the server says is answered (or null) and reschedules. */
export async function setQuizAnsweredDate(date: string | null): Promise<void> {
  try {
    if (date) await AsyncStorage.setItem(ANSWERED_KEY, date);
    else await AsyncStorage.removeItem(ANSWERED_KEY);
  } catch (error) {
    console.warn("Quiz reminder: could not save the answered date", error);
  }
  await syncReminders();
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
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: i18n.t("homeScreen.dailyQuiz"),
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  await AsyncStorage.setItem(KEY, "on");
  await syncReminders();
  return true;
}

export async function disableQuizReminder(): Promise<void> {
  await AsyncStorage.setItem(KEY, "off");
  await syncReminders();
}
