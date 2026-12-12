import React, { useState } from 'react';
import { Bell, BellOff, CalendarDays, Check, Clock, Package, X } from 'lucide-react';
import {
  formatReminderTime12h,
  type NotificationPermissionState,
} from '../hooks/useDailyReminder';

interface DailyReminderBannerProps {
  pantryCount: number;
  todayPlannedCount: number;
  reminderTime: string;
  streakDays: number;
  onCheckPantry: () => void;
  onPlanToday: () => void;
  onSnooze: () => void;
  onDismiss: () => void;
}

export const DailyReminderBanner: React.FC<DailyReminderBannerProps> = ({
  pantryCount,
  todayPlannedCount,
  reminderTime,
  streakDays,
  onCheckPantry,
  onPlanToday,
  onSnooze,
  onDismiss,
}) => {
  return (
    <section
      role="region"
      aria-label="Daily kitchen check-in reminder"
      className="bg-[#ECFDF5] border border-[#047857]/30 rounded-2xl p-5 sm:p-6 mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
    >
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#047857]">
          <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Daily Check-In · {formatReminderTime12h(reminderTime)}</span>
          {streakDays > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {streakDays}-day check-in streak
              </span>
            </>
          )}
        </div>
        <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
          Ready to check your pantry and plan today&apos;s meals?
        </h2>
        <p className="text-sm text-[#334155] leading-relaxed">
          You have{' '}
          <strong className="font-mono tabular-nums text-[#0F172A]">{pantryCount}</strong>{' '}
          {pantryCount === 1 ? 'ingredient' : 'ingredients'} in your pantry and{' '}
          <strong className="font-mono tabular-nums text-[#0F172A]">
            {todayPlannedCount} of 3
          </strong>{' '}
          meals scheduled for today.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onCheckPantry}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] transition-colors whitespace-nowrap"
        >
          <Package className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Check Pantry</span>
        </button>

        <button
          type="button"
          onClick={onPlanToday}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-white border border-[#047857] text-[#047857] text-sm font-medium hover:bg-[#047857] hover:text-white transition-colors whitespace-nowrap"
        >
          <CalendarDays className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Plan Today&apos;s Meals</span>
        </button>

        <button
          type="button"
          onClick={onSnooze}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#334155] text-sm font-medium hover:text-[#0F172A] transition-colors whitespace-nowrap"
        >
          <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Snooze 1h</span>
        </button>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss daily reminder for today"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#334155] hover:bg-white hover:text-[#0F172A]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
};

interface ReminderSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  enabled: boolean;
  reminderTime: string;
  permission: NotificationPermissionState;
  checkedInToday: boolean;
  streakDays: number;
  onSaveSettings: (enabled: boolean, time: string) => Promise<void>;
  onRequestPermission: () => Promise<NotificationPermissionState>;
  onTestReminder: () => Promise<boolean>;
}

const TIME_PRESETS = [
  { label: '7:30 AM (Breakfast)', value: '07:30' },
  { label: '9:00 AM (Morning)', value: '09:00' },
  { label: '12:00 PM (Midday)', value: '12:00' },
  { label: '4:30 PM (Dinner Prep)', value: '16:30' },
];

export const ReminderSettingsModal: React.FC<ReminderSettingsModalProps> = ({
  isOpen,
  onClose,
  enabled,
  reminderTime,
  permission,
  checkedInToday,
  streakDays,
  onSaveSettings,
  onRequestPermission,
  onTestReminder,
}) => {
  const [draftEnabled, setDraftEnabled] = useState(enabled);
  const [draftTime, setDraftTime] = useState(reminderTime);
  const [testNotice, setTestNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSettings(draftEnabled, draftTime);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-[#CBD5E1] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#CBD5E1] bg-[#F6F7FB]">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-[#047857]" aria-hidden="true" />
            <h2 id="reminder-modal-title" className="font-serif text-xl font-semibold text-[#0F172A]">
              Daily Pantry &amp; Meal Reminder
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#334155] hover:bg-[#EAEFF7]"
            aria-label="Close reminder settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-6">
          {/* Status Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#334155] border-b border-[#CBD5E1] pb-4">
            <span>
              {checkedInToday ? (
                <span className="inline-flex items-center gap-1.5 text-[#047857] font-medium">
                  <Check className="w-4 h-4" aria-hidden="true" />
                  Checked in today
                </span>
              ) : (
                'Not yet checked in today'
              )}
            </span>
            <span className="font-mono tabular-nums">
              {streakDays} {streakDays === 1 ? 'day' : 'days'} streak
            </span>
          </div>

          {/* Enable Toggle */}
          <label className="flex items-center justify-between gap-4 cursor-pointer min-h-[48px] p-4 rounded-xl border border-[#CBD5E1] bg-[#F6F7FB]">
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">Recurring Daily Prompt</p>
              <p className="text-xs text-[#334155]">
                Reminds you once a day to review pantry staples and plan meals.
              </p>
            </div>
            <input
              type="checkbox"
              checked={draftEnabled}
              onChange={(e) => setDraftEnabled(e.target.checked)}
              className="w-5 h-5 accent-[#047857] rounded shrink-0"
            />
          </label>

          {/* Time Picker + Quick Presets */}
          <div className={`space-y-3 ${draftEnabled ? '' : 'opacity-50 pointer-events-none'}`}>
            <div>
              <label htmlFor="daily-reminder-time" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Daily Reminder Time
              </label>
              <input
                id="daily-reminder-time"
                type="time"
                value={draftTime}
                onChange={(e) => setDraftTime(e.target.value)}
                className="w-full min-h-[46px] rounded-lg border border-[#CBD5E1] px-3.5 text-base font-mono tabular-nums text-[#0F172A]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {TIME_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setDraftTime(preset.value)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    draftTime === preset.value
                      ? 'bg-[#047857] border-[#047857] text-white'
                      : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Browser / Device Notification Permission */}
          <div className="rounded-xl border border-[#CBD5E1] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">Device &amp; Browser Alerts</p>
                <p className="text-xs text-[#334155] mt-0.5 leading-relaxed">
                  {permission === 'granted'
                    ? 'Enabled — you will receive native alerts alongside the in-app daily check-in banner.'
                    : permission === 'denied'
                    ? 'Blocked in browser settings — the in-app daily check-in banner remains active whenever you open Hearth & Pantry.'
                    : permission === 'unsupported'
                    ? 'Browser notifications are unavailable here — the in-app daily check-in banner remains active.'
                    : 'Allow notifications to receive alerts even when this tab is in the background.'}
                </p>
              </div>
              {permission === 'default' && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onRequestPermission();
                    if (res === 'granted') {
                      setTestNotice('Device notifications enabled.');
                    }
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#047857] text-white text-xs font-medium hover:bg-[#065F46] whitespace-nowrap shrink-0"
                >
                  Allow Alerts
                </button>
              )}
              {permission === 'denied' && (
                <BellOff className="w-5 h-5 text-[#334155] shrink-0 mt-0.5" aria-hidden="true" />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#CBD5E1]">
              <button
                type="button"
                onClick={async () => {
                  const sentNative = await onTestReminder();
                  setTestNotice(
                    sentNative
                      ? 'Sent device notification and displayed daily check-in banner.'
                      : 'Displayed the daily check-in banner at the top of the page.'
                  );
                }}
                className="text-xs font-semibold text-[#047857] hover:underline"
              >
                Send Test Reminder Now
              </button>
              {testNotice && <span className="text-xs text-[#334155]">{testNotice}</span>}
            </div>
          </div>

          {/* Save / Cancel Row */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#CBD5E1]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#CBD5E1] text-sm font-medium text-[#0F172A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46]"
            >
              Save Schedule
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
