import { useCallback, useEffect, useState } from 'react';
import type { KitchenTimer } from '../types';
import { speakText } from './useKitchenVoice';

function playKitchenChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 warm chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.18);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + idx * 0.18 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.18 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.18);
      osc.stop(ctx.currentTime + idx * 0.18 + 0.6);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

export function formatTimerSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function useKitchenTimers() {
  const [timers, setTimers] = useState<KitchenTimer[]>([]);

  const addTimer = useCallback((seconds: number, label: string) => {
    const safeSeconds = Math.max(10, Math.min(seconds, 6 * 3600));
    const newTimer: KitchenTimer = {
      id: `timer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: label.trim().slice(0, 60) || 'Kitchen Timer',
      totalSeconds: safeSeconds,
      remainingSeconds: safeSeconds,
      running: true,
      completed: false,
    };
    setTimers((prev) => [newTimer, ...prev.slice(0, 5)]);
    return newTimer.id;
  }, []);

  const toggleTimer = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              running: t.completed ? false : !t.running,
            }
          : t
      )
    );
  }, []);

  const addOneMinute = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              totalSeconds: t.totalSeconds + 60,
              remainingSeconds: t.remainingSeconds + 60,
              completed: false,
              running: true,
            }
          : t
      )
    );
  }, []);

  const resetTimer = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              remainingSeconds: t.totalSeconds,
              running: false,
              completed: false,
            }
          : t
      )
    );
  }, []);

  const removeTimer = useCallback((id: string) => {
    setTimers((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pauseAllTimers = useCallback(() => {
    setTimers((prev) => prev.map((t) => ({ ...t, running: false })));
  }, []);

  const resumeLatestTimer = useCallback(() => {
    setTimers((prev) => {
      if (prev.length === 0) return prev;
      return prev.map((t, idx) => (idx === 0 && !t.completed ? { ...t, running: true } : t));
    });
  }, []);

  useEffect(() => {
    const hasRunning = timers.some((t) => t.running && !t.completed);
    if (!hasRunning) return;

    const interval = window.setInterval(() => {
      setTimers((prev) =>
        prev.map((t) => {
          if (!t.running || t.completed) return t;
          if (t.remainingSeconds <= 1) {
            playKitchenChime();
            speakText(`Kitchen timer complete: ${t.label}`);
            return { ...t, remainingSeconds: 0, running: false, completed: true };
          }
          return { ...t, remainingSeconds: t.remainingSeconds - 1 };
        })
      );
    }, 1000);

    return () => window.clearInterval(interval);
  }, [timers]);

  return {
    timers,
    addTimer,
    toggleTimer,
    addOneMinute,
    resetTimer,
    removeTimer,
    pauseAllTimers,
    resumeLatestTimer,
  };
}
