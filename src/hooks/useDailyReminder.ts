import { useCallback, useEffect, useState } from 'react';
import { getTodayDateString } from '../context/KitchenDataContext';

const REMINDER_STORAGE_KEY = 'hearth_pantry_daily_reminder_v1';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

interface StoredReminderState {
  lastDismissedDate: string | null;
  lastNotifiedDate: string | null;
  lastCheckInDate: string | null;
  streakDays: number;
  snoozeUntil: number | null;
}

const DEFAULT_STORED: StoredReminderState = {
  lastDismissedDate: null,
  lastNotifiedDate: null,
  lastCheckInDate: null,
  streakDays: 0,
  snoozeUntil: null,
};

function readStoredState(): StoredReminderState {
  try {
    const raw = localStorage.getItem(REMINDER_STORAGE_KEY);
    if (!raw) return DEFAULT_STORED;
    return { ...DEFAULT_STORED, ...(JSON.parse(raw) as Partial<StoredReminderState>) };
  } catch {
    return DEFAULT_STORED;
  }
}

function writeStoredState(state: StoredReminderState) {
  try {
    localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function getYesterdayDateString(): string {
  const now = new Date();
  const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(
    yest.getDate()
  ).padStart(2, '0')}`;
}

export function formatReminderTime12h(time24: string): string {
  const [hRaw, mRaw] = time24.split(':').map(Number);
  if (Number.isNaN(hRaw) || Number.isNaN(mRaw)) return '9:00 AM';
  const suffix = hRaw >= 12 ? 'PM' : 'AM';
  const hour12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${hour12}:${String(mRaw).padStart(2, '0')} ${suffix}`;
}

function hasReachedScheduledTime(time24: string): boolean {
  const [targetH, targetM] = time24.split(':').map(Number);
  if (Number.isNaN(targetH) || Number.isNaN(targetM)) return false;
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = targetH * 60 + targetM;
  return currentMinutes >= targetMinutes;
}

async function sendBrowserNotification(title: string, body: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: 'hearth-daily-kitchen-checkin',
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: 'hearth-daily-kitchen-checkin',
    });
    return true;
  } catch {
    return false;
  }
}

interface UseDailyReminderParams {
  enabled: boolean;
  reminderTime: string;
  pantryCount: number;
  todayPlannedMealsCount: number;
}

export function useDailyReminder({
  enabled,
  reminderTime,
  pantryCount,
  todayPlannedMealsCount,
}: UseDailyReminderParams) {
  const [stored, setStored] = useState<StoredReminderState>(() => readStoredState());
  const [isPromptVisible, setIsPromptVisible] = useState(false);
  const [manualPreview, setManualPreview] = useState(false);
  const [permission, setPermission] = useState<NotificationPermissionState>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission as NotificationPermissionState;
  });

  useEffect(() => {
    writeStoredState(stored);
  }, [stored]);

  const buildNotificationBody = useCallback(() => {
    const mealText =
      todayPlannedMealsCount === 0
        ? 'No meals planned for today yet.'
        : `${todayPlannedMealsCount} of 3 meals planned for today.`;
    return `You have ${pantryCount} ingredients logged in your pantry. ${mealText} Take a minute to check your pantry and plan today's table.`;
  }, [pantryCount, todayPlannedMealsCount]);

  // Recurring daily schedule evaluator (checks immediately and every 30s)
  useEffect(() => {
    const evaluateSchedule = () => {
      if (manualPreview) {
        setIsPromptVisible(true);
        return;
      }

      if (!enabled) {
        setIsPromptVisible(false);
        return;
      }

      const today = getTodayDateString();
      if (stored.lastDismissedDate === today || stored.lastCheckInDate === today) {
        setIsPromptVisible(false);
        return;
      }

      if (stored.snoozeUntil && Date.now() < stored.snoozeUntil) {
        setIsPromptVisible(false);
        return;
      }

      if (hasReachedScheduledTime(reminderTime)) {
        setIsPromptVisible(true);

        if (stored.lastNotifiedDate !== today && permission === 'granted') {
          void sendBrowserNotification(
            'Daily Pantry & Meal Check-In',
            buildNotificationBody()
          );
          setStored((prev) => ({ ...prev, lastNotifiedDate: today }));
        }
      } else {
        setIsPromptVisible(false);
      }
    };

    evaluateSchedule();
    const interval = window.setInterval(evaluateSchedule, 30_000);
    return () => window.clearInterval(interval);
  }, [
    enabled,
    manualPreview,
    reminderTime,
    stored.lastDismissedDate,
    stored.lastCheckInDate,
    stored.lastNotifiedDate,
    stored.snoozeUntil,
    permission,
    buildNotificationBody,
  ]);

  const requestNotificationPermission = useCallback(async (): Promise<NotificationPermissionState> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported';
    }
    try {
      const result = await Notification.requestPermission();
      const next = result as NotificationPermissionState;
      setPermission(next);
      return next;
    } catch {
      return permission;
    }
  }, [permission]);

  const dismissForToday = useCallback(() => {
    const today = getTodayDateString();
    setManualPreview(false);
    setStored((prev) => ({
      ...prev,
      lastDismissedDate: today,
      snoozeUntil: null,
    }));
    setIsPromptVisible(false);
  }, []);

  const snoozeOneHour = useCallback(() => {
    setManualPreview(false);
    setStored((prev) => ({
      ...prev,
      snoozeUntil: Date.now() + 60 * 60 * 1000,
    }));
    setIsPromptVisible(false);
  }, []);

  const markCheckedInToday = useCallback(() => {
    const today = getTodayDateString();
    const yesterday = getYesterdayDateString();
    setManualPreview(false);
    setStored((prev) => {
      if (prev.lastCheckInDate === today) return prev;
      const nextStreak = prev.lastCheckInDate === yesterday ? prev.streakDays + 1 : 1;
      return {
        ...prev,
        lastCheckInDate: today,
        lastDismissedDate: today,
        snoozeUntil: null,
        streakDays: nextStreak,
      };
    });
    setIsPromptVisible(false);
  }, []);

  const triggerTestReminder = useCallback(async () => {
    setManualPreview(true);
    setIsPromptVisible(true);
    const sentNative = await sendBrowserNotification(
      'Daily Pantry & Meal Check-In',
      buildNotificationBody()
    );
    return sentNative;
  }, [buildNotificationBody]);

  const checkedInToday = stored.lastCheckInDate === getTodayDateString();

  return {
    isPromptVisible,
    permission,
    checkedInToday,
    streakDays: stored.streakDays,
    requestNotificationPermission,
    dismissForToday,
    snoozeOneHour,
    markCheckedInToday,
    triggerTestReminder,
  };
}
