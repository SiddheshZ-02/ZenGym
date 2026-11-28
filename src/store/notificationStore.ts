import {
  cancelReminder,
  clearLocalReminderSchedule,
  getCurrentTimeZone,
  getScheduledNotificationIds,
  loadLocalReminderSchedule,
  requestNotificationPermissions,
  saveLocalReminderSchedule,
  scheduleDayReminder,
} from "@/services/ReminderServices";
import type { LocalReminderSchedule } from "@/services/ReminderServices";
import { supabase } from "@/services/supabaseClient";
import {
  createApiCacheKey,
  dedupeApiRequest,
  isApiCacheFresh,
  readApiCache,
  writeApiCache,
} from "./apiCache";
import { Alert, Linking } from "react-native";
import { create } from "zustand";

const getAuthStore = () => require("./authStore").useAuthStore;
const REMINDER_CACHE_MAX_AGE = 5 * 60 * 1000;

export interface WorkoutReminderSetting {
  id: number;
  user_id: string;
  is_enabled: boolean;
  reminder_time: string | null;
  reminder_days: string[];
  notification_ids: Record<string, string>;
}

interface NotificationState {
  setting: WorkoutReminderSetting | null;
  loading: boolean;
  syncing: boolean;
  error: string | null;
  fetchReminderSetting: (forceRefresh?: boolean) => Promise<void>;
  enableReminder: (
    hour: number,
    minute: number,
    activeDays: string[],
  ) => Promise<boolean>;
  disableReminder: () => Promise<boolean>;
  updateReminderTime: (
    hour: number,
    minute: number,
    activeDays: string[],
  ) => Promise<boolean>;
  syncReminderDays: (activeDays: string[]) => Promise<void>;
  clearReminderSetting: () => void;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unexpected reminder error";
}

function getSettingDays(setting: WorkoutReminderSetting): string[] {
  return setting.reminder_days?.length
    ? setting.reminder_days
    : Object.keys(setting.notification_ids ?? {});
}

function mergeNotificationIds(
  ...records: (Record<string, string> | null | undefined)[]
): Record<string, string> {
  return Object.assign({}, ...records);
}

async function cancelNotificationIds(ids: Record<string, string>) {
  const results = await Promise.allSettled(
    Object.values(ids).map(cancelReminder),
  );
  const failure = results.find(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );
  if (failure) throw failure.reason;
}

async function scheduleDays(
  days: string[],
  hour: number,
  minute: number,
): Promise<Record<string, string>> {
  const ids: Record<string, string> = {};
  try {
    for (const day of days) {
      ids[day] = await scheduleDayReminder(day, hour, minute);
    }
    return ids;
  } catch (error) {
    await cancelNotificationIds(ids).catch((cancelError) => {
      console.error(
        "Failed to clean up partially scheduled reminders:",
        cancelError,
      );
    });
    throw error;
  }
}

function getScheduleSignature(
  reminderTime: string,
  activeDays: string[],
): string {
  return `${reminderTime.slice(0, 5)}|${[...activeDays].sort().join(",")}|${getCurrentTimeZone()}`;
}

function showNotificationPermissionAlert() {
  Alert.alert(
    "Permission Needed",
    "Notifications are disabled. Enable them in Settings to receive workout reminders.",
    [
      { text: "Open Settings", onPress: () => Linking.openSettings() },
      { text: "Cancel", style: "cancel" },
    ],
  );
}

function showApproximateTimingAlert() {
  Alert.alert(
    "Reminders May Be Delayed",
    "Android exact-alarm access is off. The reminder is still scheduled, but Android may deliver it later than selected.",
  );
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  setting: null,
  loading: false,
  syncing: false,
  error: null,

  fetchReminderSetting: async (forceRefresh = false) => {
    const user = getAuthStore().getState().user;
    if (!user) {
      set({ setting: null, loading: false, error: null });
      return;
    }
    if (get().syncing) return;

    const cacheKey = createApiCacheKey("user", user.id, "reminder-setting");
    const cached =
      await readApiCache<WorkoutReminderSetting | null>(cacheKey);
    if (getAuthStore().getState().user?.id !== user.id) return;

    const applySetting = async (
      setting: WorkoutReminderSetting | null,
      persist = true,
    ): Promise<void> => {
      if (getAuthStore().getState().user?.id !== user.id) return;
      set({ setting });

      let normalizedSetting = setting;
      if (!setting?.is_enabled) {
        const localSchedule = await loadLocalReminderSchedule(user.id);
        await cancelNotificationIds(
          mergeNotificationIds(
            localSchedule?.notificationIds,
            setting?.notification_ids,
          ),
        );
        await clearLocalReminderSchedule(user.id);

        if (setting && Object.keys(setting.notification_ids).length > 0) {
          const { error: clearError } = await supabase
            .from("workout_reminder_settings")
            .update({ notification_ids: {} })
            .eq("user_id", user.id);
          if (clearError) throw clearError;
          normalizedSetting = { ...setting, notification_ids: {} };
        }
      }

      if (getAuthStore().getState().user?.id === user.id) {
        set({ setting: normalizedSetting });
        if (persist || normalizedSetting !== setting) {
          await writeApiCache(cacheKey, normalizedSetting);
        }
      }
    };

    if (cached) {
      set({ setting: cached.value, loading: false, error: null });
      if (!forceRefresh && isApiCacheFresh(cached, REMINDER_CACHE_MAX_AGE)) {
        try {
          await applySetting(cached.value, false);
        } catch (error) {
          console.error("Error reconciling cached workout reminder:", error);
          set({ error: getErrorMessage(error) });
        }
        return;
      }
    } else {
      set({ loading: true, error: null });
    }

    try {
      const setting = await dedupeApiRequest(cacheKey, async () => {
        const { data, error } = await supabase
          .from("workout_reminder_settings")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();
        if (error) throw error;

        return data
          ? ({
              ...data,
              reminder_days:
                data.reminder_days ??
                Object.keys(data.notification_ids ?? {}),
              notification_ids: data.notification_ids ?? {},
            } as WorkoutReminderSetting)
          : null;
      });
      await applySetting(setting);
      if (getAuthStore().getState().user?.id === user.id) {
        set({ loading: false, error: null });
      }
    } catch (error) {
      console.error("Error loading workout reminder:", error);
      if (getAuthStore().getState().user?.id === user.id) {
        set({ error: getErrorMessage(error), loading: false });
      }
    }
  },

  enableReminder: async (hour, minute, activeDays) => {
    const user = getAuthStore().getState().user;
    if (!user) return false;

    const days = [...new Set(activeDays)];
    if (
      !Number.isInteger(hour) ||
      hour < 0 ||
      hour > 23 ||
      !Number.isInteger(minute) ||
      minute < 0 ||
      minute > 59 ||
      days.length === 0
    ) {
      set({
        error: "Choose a valid reminder time and at least one workout day.",
      });
      return false;
    }

    let newIds: Record<string, string> = {};
    let savedSchedule = false;
    let savedSetting = false;
    let previousLocalSchedule: LocalReminderSchedule | null = null;
    try {
      const permissionStatus = await requestNotificationPermissions();
      if (permissionStatus === "denied") {
        showNotificationPermissionAlert();
        return false;
      }
      if (permissionStatus === "partial") showApproximateTimingAlert();

      previousLocalSchedule = await loadLocalReminderSchedule(user.id);
      const existing = get().setting;
      const reminderTime = `${hour.toString().padStart(2, "0")}:${minute
        .toString()
        .padStart(2, "0")}:00`;
      const signature = getScheduleSignature(reminderTime, days);
      newIds = await scheduleDays(days, hour, minute);

      await saveLocalReminderSchedule(user.id, {
        notificationIds: newIds,
        signature,
      });
      savedSchedule = true;

      const { data, error } = await supabase
        .from("workout_reminder_settings")
        .upsert(
          {
            user_id: user.id,
            is_enabled: true,
            reminder_time: reminderTime,
            reminder_days: days,
            notification_ids: {},
          },
          { onConflict: "user_id" },
        )
        .select("id")
        .single();
      if (error) throw error;
      savedSetting = true;

      const setting: WorkoutReminderSetting = {
        id: data.id,
        user_id: user.id,
        is_enabled: true,
        reminder_time: reminderTime,
        reminder_days: days,
        notification_ids: {},
      };
      if (getAuthStore().getState().user?.id === user.id) {
        set({ setting, error: null });
        await writeApiCache(
          createApiCacheKey("user", user.id, "reminder-setting"),
          setting,
        );
      }

      const oldIds = mergeNotificationIds(
        previousLocalSchedule?.notificationIds,
        existing?.notification_ids,
      );
      const newIdSet = new Set(Object.values(newIds));
      try {
        await cancelNotificationIds(
          Object.fromEntries(
            Object.entries(oldIds).filter(([, id]) => !newIdSet.has(id)),
          ),
        );
      } catch (cleanupError) {
        console.error(
          "Could not cancel all previous reminder schedules:",
          cleanupError,
        );
        Alert.alert(
          "Reminder Saved",
          "Your new reminder is active, but an older scheduled notification could not be cancelled.",
        );
      }
      return true;
    } catch (error) {
      if (savedSchedule && !savedSetting) {
        try {
          if (previousLocalSchedule) {
            await saveLocalReminderSchedule(user.id, previousLocalSchedule);
          } else {
            await clearLocalReminderSchedule(user.id);
          }
        } catch (restoreError) {
          console.error(
            "Failed to restore previous reminder data:",
            restoreError,
          );
        }
      }
      if (!savedSetting && Object.keys(newIds).length) {
        await cancelNotificationIds(newIds).catch((cancelError) => {
          console.error(
            "Failed to clean up newly scheduled reminders:",
            cancelError,
          );
        });
      }
      console.error("Error enabling workout reminder:", error);
      Alert.alert("Unable to Set Reminder", getErrorMessage(error));
      set({ error: getErrorMessage(error) });
      return false;
    }
  },

  updateReminderTime: async (hour, minute, activeDays) => {
    const user = getAuthStore().getState().user;
    if (!user) return false;

    if (
      !Number.isInteger(hour) ||
      hour < 0 ||
      hour > 23 ||
      !Number.isInteger(minute) ||
      minute < 0 ||
      minute > 59
    ) {
      set({ error: "Please select a valid reminder time." });
      return false;
    }

    const existing = get().setting;

    // If reminders are already ON, update the time and reschedule.
    if (existing?.is_enabled) {
      return get().enableReminder(hour, minute, activeDays);
    }

    // If reminders are OFF, save only the preferred time.
    // Do not request notification permissions or schedule anything.
    try {
      const days = [
        ...new Set(
          activeDays.length > 0 ? activeDays : (existing?.reminder_days ?? []),
        ),
      ];

      const reminderTime = `${hour.toString().padStart(2, "0")}:${minute
        .toString()
        .padStart(2, "0")}:00`;

      const { data, error } = await supabase
        .from("workout_reminder_settings")
        .upsert(
          {
            user_id: user.id,
            is_enabled: false,
            reminder_time: reminderTime,
            reminder_days: days,
            notification_ids: {},
          },
          { onConflict: "user_id" },
        )
        .select("id")
        .single();

      if (error) throw error;

      const setting: WorkoutReminderSetting = {
        id: data.id,
        user_id: user.id,
        is_enabled: false,
        reminder_time: reminderTime,
        reminder_days: days,
        notification_ids: {},
      };
      if (getAuthStore().getState().user?.id === user.id) {
        set({ setting, error: null });
        await writeApiCache(
          createApiCacheKey("user", user.id, "reminder-setting"),
          setting,
        );
      }

      return true;
    } catch (error) {
      console.error("Error updating workout reminder time:", error);

      Alert.alert("Update Failed", getErrorMessage(error));

      set({ error: getErrorMessage(error) });

      return false;
    }
  },

  disableReminder: async () => {
    const user = getAuthStore().getState().user;
    if (!user) return false;

    try {
      const existing = get().setting;
      const { error } = await supabase
        .from("workout_reminder_settings")
        .update({ is_enabled: false, notification_ids: {} })
        .eq("user_id", user.id);
      if (error) throw error;

      const setting = existing
        ? { ...existing, is_enabled: false, notification_ids: {} }
        : null;
      if (getAuthStore().getState().user?.id === user.id) {
        set({ setting, error: null });
        await writeApiCache(
          createApiCacheKey("user", user.id, "reminder-setting"),
          setting,
        );
      }
      await cancelNotificationIds(
        mergeNotificationIds(
          (await loadLocalReminderSchedule(user.id))?.notificationIds,
          existing?.notification_ids,
        ),
      );
      await clearLocalReminderSchedule(user.id);
      return true;
    } catch (error) {
      console.error("Error disabling workout reminder:", error);
      Alert.alert("Update Failed", getErrorMessage(error));
      set({ error: getErrorMessage(error) });
      return false;
    }
  },

  syncReminderDays: async (activeDays) => {
    if (get().loading || get().syncing) return;
    const setting = get().setting;
    if (!setting?.is_enabled || !setting.reminder_time) return;
    set({ syncing: true });

    try {
      if (activeDays.length === 0) {
        await get().disableReminder();
        return;
      }

      const days = [...new Set(activeDays)];
      const signature = getScheduleSignature(setting.reminder_time, days);
      const schedule = await loadLocalReminderSchedule(setting.user_id);
      const scheduledIds = await getScheduledNotificationIds();
      const daysMatch =
        JSON.stringify([...getSettingDays(setting)].sort()) ===
        JSON.stringify([...days].sort());
      const savedIds = Object.values(schedule?.notificationIds ?? {});
      const allNotificationsExist =
        savedIds.length === days.length &&
        savedIds.every((id) => scheduledIds.has(id));

      if (
        daysMatch &&
        schedule?.signature === signature &&
        allNotificationsExist
      ) {
        return;
      }

      const [hour, minute] = setting.reminder_time.split(":").map(Number);
      await get().enableReminder(hour, minute, days);
    } catch (error) {
      console.error("Failed to reconcile workout reminders:", error);
      Alert.alert("Reminder Sync Failed", getErrorMessage(error));
      set({ error: getErrorMessage(error) });
    } finally {
      set({ syncing: false });
    }
  },

  clearReminderSetting: () =>
    set({ setting: null, loading: false, syncing: false, error: null }),
}));
