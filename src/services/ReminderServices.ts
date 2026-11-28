import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SchedulableNotificationTriggerInput } from "expo-notifications";
import { Platform } from "react-native";

type NotificationsModule = typeof import("expo-notifications");

export interface LocalReminderSchedule {
  notificationIds: Record<string, string>;
  signature: string;
}

let notificationsModulePromise: Promise<NotificationsModule | null> | null =
  null;

async function getNotificationsModule(): Promise<NotificationsModule | null> {
  if (!notificationsModulePromise) {
    notificationsModulePromise = import("expo-notifications")
      .then((Notifications) => {
        Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldPlaySound: true,
            shouldSetBadge: true,
            shouldShowBanner: true,
            shouldShowList: true,
          }),
        });
        return Notifications;
      })
      .catch((error) => {
        console.warn(
          "expo-notifications is unavailable in this runtime:",
          error,
        );
        return null;
      });
  }

  return notificationsModulePromise;
}

const dayNameToWeekday: Record<string, number> = {
  Sunday: 1,
  Monday: 2,
  Tuesday: 3,
  Wednesday: 4,
  Thursday: 5,
  Friday: 6,
  Saturday: 7,
};

function getLocalScheduleKey(userId: string): string {
  return `@zengym/local-workout-reminders/${userId}`;
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    typeof value === "object" &&
    value !== null &&
    Object.values(value).every((item) => typeof item === "string")
  );
}

export function getCurrentTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export async function loadLocalReminderSchedule(
  userId: string,
): Promise<LocalReminderSchedule | null> {
  const raw = await AsyncStorage.getItem(getLocalScheduleKey(userId));
  if (!raw) return null;

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    console.error("Stored local reminder schedule is invalid JSON:", error);
    throw new Error(
      "Saved reminder data is corrupted. Please reset the reminder.",
    );
  }

  if (typeof value !== "object" || value === null || !("signature" in value)) {
    throw new Error(
      "Saved reminder data is invalid. Please reset the reminder.",
    );
  }

  const schedule = value as { signature: unknown; notificationIds: unknown };
  if (
    typeof schedule.signature !== "string" ||
    !isStringRecord(schedule.notificationIds)
  ) {
    throw new Error(
      "Saved reminder data is invalid. Please reset the reminder.",
    );
  }

  return {
    signature: schedule.signature,
    notificationIds: schedule.notificationIds,
  };
}

export async function saveLocalReminderSchedule(
  userId: string,
  schedule: LocalReminderSchedule,
): Promise<void> {
  await AsyncStorage.setItem(
    getLocalScheduleKey(userId),
    JSON.stringify(schedule),
  );
}

export async function clearLocalReminderSchedule(
  userId: string,
): Promise<void> {
  await AsyncStorage.removeItem(getLocalScheduleKey(userId));
}

export async function getScheduledNotificationIds(): Promise<Set<string>> {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    throw new Error("Expo notifications are unavailable in this runtime.");
  }

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return new Set(scheduled.map(({ identifier }) => identifier));
}

export async function requestNotificationPermissions(): Promise<
  "granted" | "denied" | "partial"
> {
  const Notifications = await getNotificationsModule();
  if (!Notifications) return "denied";

  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== "granted") {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (permission.status !== "granted") return "denied";

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Workout Reminders",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#32CD32",
    });

    const exactAlarm = await Notifications.getExactAlarmPermissionsAsync();
    if (!exactAlarm.granted) {
      const requested = await Notifications.requestExactAlarmPermissionsAsync();
      if (!requested.granted) return "partial";
    }
  }

  return "granted";
}

export async function scheduleDayReminder(
  dayOfWeek: string,
  hour: number,
  minute: number,
): Promise<string> {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    throw new Error("Expo notifications are unavailable in this runtime.");
  }

  const weekday = dayNameToWeekday[dayOfWeek];
  if (
    !weekday ||
    !Number.isInteger(hour) ||
    hour < 0 ||
    hour > 23 ||
    !Number.isInteger(minute) ||
    minute < 0 ||
    minute > 59
  ) {
    throw new Error("The selected workout reminder day or time is invalid.");
  }

  const trigger: SchedulableNotificationTriggerInput =
    Platform.OS === "android"
      ? {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday,
          hour,
          minute,
          channelId: "default",
          delivery: "bestEffort",
        }
      : {
          type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
          weekday,
          hour,
          minute,
          repeats: true,
        };

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Workout Reminder",
      body: `Time for your ${dayOfWeek} workout!`,
      sound: "default",
      data: { day: dayOfWeek },
    },
    trigger,
  });
}

export async function cancelReminder(notificationId: string): Promise<void> {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    throw new Error("Expo notifications are unavailable in this runtime.");
  }
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}
