import React, { useState } from 'react';
import { Mic, MicOff, Pause, Play, Plus, RotateCcw, Timer, Trash2, X } from 'lucide-react';
import type { KitchenTimer } from '../types';
import { formatTimerSeconds } from '../hooks/useKitchenTimers';

interface KitchenTimerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  timers: KitchenTimer[];
  onAddTimer: (seconds: number, label: string) => void;
  onToggleTimer: (id: string) => void;
  onAddOneMinute: (id: string) => void;
  onResetTimer: (id: string) => void;
  onRemoveTimer: (id: string) => void;
  voiceListening: boolean;
  voiceSupported: boolean;
  lastTranscript: string;
  lastFeedback: string;
  onToggleVoice: () => void;
  onQuickVoiceCommand: (phrase: string) => void;
}

const PRESETS = [
  { label: 'Boil Eggs (7m)', minutes: 7 },
  { label: 'Simmer Grains (15m)', minutes: 15 },
  { label: 'Roast Veggies (22m)', minutes: 22 },
  { label: 'Rest Meat (5m)', minutes: 5 },
];

export const KitchenTimerDrawer: React.FC<KitchenTimerDrawerProps> = ({
  isOpen,
  onClose,
  timers,
  onAddTimer,
  onToggleTimer,
  onAddOneMinute,
  onResetTimer,
  onRemoveTimer,
  voiceListening,
  voiceSupported,
  lastTranscript,
  lastFeedback,
  onToggleVoice,
  onQuickVoiceCommand,
}) => {
  const [label, setLabel] = useState('');
  const [minutes, setMinutes] = useState(10);
  const [seconds, setSeconds] = useState(0);

  if (!isOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Math.max(0, Number(minutes) || 0) * 60 + Math.max(0, Number(seconds) || 0);
    if (total < 10) return;
    onAddTimer(total, label.trim() || `${minutes}m Kitchen Timer`);
    setLabel('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/45 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kitchen-assistant-title"
    >
      <div className="w-full max-w-md bg-white h-full border-l border-[#CBD5E1] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#CBD5E1] bg-[#F6F7FB]">
          <h2 id="kitchen-assistant-title" className="font-serif text-xl font-semibold text-[#0F172A]">
            Kitchen Timers &amp; Voice
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#334155] hover:bg-[#EAEFF7]"
            aria-label="Close kitchen assistant"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Hands-Free Voice Section */}
          <section className="space-y-3 border-b border-[#CBD5E1] pb-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
                  Hands-Free Voice Control
                </h3>
                <p className="text-sm text-[#334155]">
                  Control steps, timers, and search while your hands are busy.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleVoice}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  voiceListening
                    ? 'bg-[#BE123C] text-white hover:bg-[#9F1239]'
                    : 'bg-[#047857] text-white hover:bg-[#065F46]'
                }`}
              >
                {voiceListening ? (
                  <>
                    <MicOff className="w-4 h-4" aria-hidden="true" />
                    <span>Stop Listening</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    <span>Start Voice</span>
                  </>
                )}
              </button>
            </div>

            {!voiceSupported && (
              <p className="text-sm text-[#B45309] bg-[#FEF3C7] px-3.5 py-2.5 rounded-lg">
                Your browser does not expose continuous speech recognition. You can still tap the quick commands below or use Read Aloud inside any recipe.
              </p>
            )}

            {(lastTranscript || lastFeedback) && (
              <div className="bg-[#F6F7FB] border border-[#CBD5E1] rounded-lg p-3.5 text-sm space-y-1">
                {lastTranscript && (
                  <p className="text-[#334155]">
                    Heard: <strong className="text-[#0F172A]">&ldquo;{lastTranscript}&rdquo;</strong>
                  </p>
                )}
                {lastFeedback && <p className="text-[#047857] font-medium">{lastFeedback}</p>}
              </div>
            )}

            <div>
              <p className="text-xs font-medium text-[#334155] mb-2">Try saying or tapping:</p>
              <div className="flex flex-wrap gap-2">
                {[
                  'Start timer for 5 minutes',
                  'Next step',
                  'Read ingredients',
                  'Search salmon',
                  'Go to groceries',
                ].map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => onQuickVoiceCommand(phrase)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#0F172A] hover:border-[#047857] transition-colors"
                  >
                    &ldquo;{phrase}&rdquo;
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Active Timers List */}
          <section className="space-y-4">
            <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
              Active Timers ({timers.length})
            </h3>

            {timers.length === 0 ? (
              <p className="text-sm text-[#334155] bg-[#F6F7FB] border border-[#CBD5E1] rounded-xl p-5">
                No timers running. Start one below or tap any timer button inside a recipe step.
              </p>
            ) : (
              <ul className="space-y-3">
                {timers.map((t) => (
                  <li
                    key={t.id}
                    className={`rounded-xl border p-4 space-y-3 ${
                      t.completed
                        ? 'bg-[#FFF1F2] border-[#BE123C]/40'
                        : 'bg-[#F6F7FB] border-[#CBD5E1]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0F172A] truncate">{t.label}</p>
                        <p
                          className={`font-mono tabular-nums text-3xl font-semibold mt-1 ${
                            t.completed ? 'text-[#BE123C]' : 'text-[#0F172A]'
                          }`}
                        >
                          {t.completed ? 'DONE 00:00' : formatTimerSeconds(t.remainingSeconds)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveTimer(t.id)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#334155] hover:bg-white hover:text-[#BE123C]"
                        aria-label={`Delete timer ${t.label}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {!t.completed && (
                        <button
                          type="button"
                          onClick={() => onToggleTimer(t.id)}
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-[#047857] text-white text-xs font-medium hover:bg-[#065F46]"
                        >
                          {t.running ? (
                            <>
                              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Resume</span>
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onAddOneMinute(t.id)}
                        className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A] text-xs font-medium hover:border-[#047857]"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>1 min</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onResetTimer(t.id)}
                        className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A] text-xs font-medium hover:border-[#047857]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Add Custom Timer Form */}
          <section className="space-y-4 border-t border-[#CBD5E1] pt-6">
            <h3 className="font-serif text-lg font-semibold text-[#0F172A]">New Cooking Timer</h3>

            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => onAddTimer(p.minutes * 60, p.label)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#0F172A] hover:border-[#047857]"
                >
                  <Timer className="w-3.5 h-3.5 text-[#047857]" aria-hidden="true" />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>

            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label htmlFor="timer-label" className="block text-xs font-medium text-[#334155] mb-1">
                  Timer Label
                </label>
                <input
                  id="timer-label"
                  type="text"
                  maxLength={60}
                  placeholder="e.g. Simmer soup or Bake sourdough"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="timer-min" className="block text-xs font-medium text-[#334155] mb-1">
                    Minutes
                  </label>
                  <input
                    id="timer-min"
                    type="number"
                    min={0}
                    max={360}
                    value={minutes}
                    onChange={(e) => setMinutes(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3.5 text-sm font-mono tabular-nums text-[#0F172A]"
                  />
                </div>
                <div>
                  <label htmlFor="timer-sec" className="block text-xs font-medium text-[#334155] mb-1">
                    Seconds
                  </label>
                  <input
                    id="timer-sec"
                    type="number"
                    min={0}
                    max={59}
                    value={seconds}
                    onChange={(e) => setSeconds(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3.5 text-sm font-mono tabular-nums text-[#0F172A]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] transition-colors"
              >
                Start Custom Timer
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};
