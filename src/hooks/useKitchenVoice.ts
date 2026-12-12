import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveTab, DietaryTag } from '../types';

export interface VoiceCommandCallbacks {
  onNextStep: () => void;
  onPrevStep: () => void;
  onRepeatStep: () => void;
  onReadIngredients: () => void;
  onStartTimer: (seconds: number, label: string) => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onNavigate: (tab: ActiveTab) => void;
  onSearch: (query: string) => void;
  onToggleDiet: (tag: DietaryTag) => void;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const DIET_MATCHERS: Array<{ keyword: string; tag: DietaryTag }> = [
  { keyword: 'vegetarian', tag: 'Vegetarian' },
  { keyword: 'vegan', tag: 'Vegan' },
  { keyword: 'gluten free', tag: 'Gluten-Free' },
  { keyword: 'gluten-free', tag: 'Gluten-Free' },
  { keyword: 'dairy free', tag: 'Dairy-Free' },
  { keyword: 'dairy-free', tag: 'Dairy-Free' },
  { keyword: 'low carb', tag: 'Low-Carb' },
  { keyword: 'low-carb', tag: 'Low-Carb' },
  { keyword: 'keto', tag: 'Low-Carb' },
  { keyword: 'high protein', tag: 'High-Protein' },
  { keyword: 'high-protein', tag: 'High-Protein' },
  { keyword: 'nut free', tag: 'Nut-Free' },
  { keyword: 'heart healthy', tag: 'Heart-Healthy' },
];

export function speakText(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.96;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis failures on restricted devices
  }
}

export function stopSpeaking() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

export function useKitchenVoice(callbacks: VoiceCommandCallbacks) {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');
  const [lastFeedback, setLastFeedback] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const callbacksRef = useRef(callbacks);
  const shouldKeepListeningRef = useRef(false);

  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    setIsSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  const processTranscript = useCallback((rawText: string) => {
    const text = rawText.trim().toLowerCase();
    if (!text) return;
    setLastTranscript(rawText.trim());
    const cb = callbacksRef.current;

    // Timer commands: "start timer for 5 minutes", "set timer 30 seconds"
    const timerMatch = text.match(
      /(?:start|set)\s+(?:a\s+)?timer(?:\s+for)?\s+(\d+)\s*(minute|minutes|min|second|seconds|sec)/i
    );
    if (timerMatch) {
      const amount = parseInt(timerMatch[1], 10);
      const unit = timerMatch[2].toLowerCase();
      if (amount > 0 && amount <= 180) {
        const seconds = unit.startsWith('min') ? amount * 60 : amount;
        const label = `Voice Timer (${amount} ${unit.startsWith('min') ? 'min' : 'sec'})`;
        cb.onStartTimer(seconds, label);
        const msg = `Started timer for ${amount} ${unit.startsWith('min') ? 'minutes' : 'seconds'}.`;
        setLastFeedback(msg);
        speakText(msg);
        return;
      }
    }

    if (text.includes('pause timer') || text.includes('stop timer')) {
      cb.onPauseTimer();
      setLastFeedback('Paused active timer.');
      speakText('Timer paused.');
      return;
    }

    if (text.includes('resume timer') || text.includes('continue timer')) {
      cb.onResumeTimer();
      setLastFeedback('Resumed timer.');
      speakText('Timer resumed.');
      return;
    }

    if (text.includes('next step') || text === 'next') {
      cb.onNextStep();
      setLastFeedback('Moved to next cooking step.');
      return;
    }

    if (text.includes('previous step') || text.includes('go back') || text === 'back') {
      cb.onPrevStep();
      setLastFeedback('Moved to previous step.');
      return;
    }

    if (text.includes('repeat step') || text.includes('read step') || text === 'repeat') {
      cb.onRepeatStep();
      setLastFeedback('Reading current step aloud.');
      return;
    }

    if (text.includes('read ingredients') || text.includes('list ingredients')) {
      cb.onReadIngredients();
      setLastFeedback('Reading ingredients aloud.');
      return;
    }

    if (text.includes('pantry') || text.includes('inventory')) {
      cb.onNavigate('pantry');
      setLastFeedback('Opened Pantry Inventory.');
      speakText('Opening pantry inventory.');
      return;
    }

    if (text.includes('grocer') || text.includes('shopping list')) {
      cb.onNavigate('groceries');
      setLastFeedback('Opened Grocery List.');
      speakText('Opening grocery list.');
      return;
    }

    if (text.includes('meal plan') || text.includes('weekly plan')) {
      cb.onNavigate('plan');
      setLastFeedback('Opened Meal Plan.');
      speakText('Opening meal plan.');
      return;
    }

    if (text.includes('nutrition') || text.includes('calories') || text.includes('tracker')) {
      cb.onNavigate('nutrition');
      setLastFeedback('Opened Nutrition Tracker.');
      speakText('Opening nutrition tracker.');
      return;
    }

    if (text.includes('family') || text.includes('circle') || text.includes('share')) {
      cb.onNavigate('family');
      setLastFeedback('Opened Family Circles.');
      speakText('Opening family meal circles.');
      return;
    }

    if (text.includes('recipes') || text.includes('home')) {
      cb.onNavigate('recipes');
      setLastFeedback('Opened Recipes.');
      return;
    }

    for (const matcher of DIET_MATCHERS) {
      if (text.includes(matcher.keyword)) {
        cb.onToggleDiet(matcher.tag);
        const msg = `Toggled ${matcher.tag} filter.`;
        setLastFeedback(msg);
        speakText(msg);
        return;
      }
    }

    const searchMatch = text.match(/(?:search|find)\s+(?:for\s+)?(.+)/i);
    if (searchMatch && searchMatch[1]) {
      const q = searchMatch[1].trim();
      cb.onNavigate('recipes');
      cb.onSearch(q);
      const msg = `Searching recipes for ${q}.`;
      setLastFeedback(msg);
      speakText(msg);
      return;
    }

    setLastFeedback(`Heard "${rawText.trim()}" — try "Next step", "Start timer for 5 minutes", or "Search salmon".`);
  }, []);

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setLastFeedback('Voice recognition is not supported in this browser. Read-aloud controls remain available.');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        const lastIdx = event.results.length - 1;
        if (lastIdx >= 0 && event.results[lastIdx]?.isFinal) {
          const transcript = event.results[lastIdx][0]?.transcript || '';
          processTranscript(transcript);
        }
      };

      recognition.onerror = (event: { error: string }) => {
        if (event.error === 'not-allowed') {
          setLastFeedback('Microphone access was blocked. Allow microphone permission to use hands-free commands.');
          shouldKeepListeningRef.current = false;
          setIsListening(false);
        }
      };

      recognition.onend = () => {
        if (shouldKeepListeningRef.current) {
          try {
            recognition.start();
          } catch {
            setIsListening(false);
          }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = recognition;
      shouldKeepListeningRef.current = true;
      recognition.start();
      setIsListening(true);
      setLastFeedback('Listening — say "Next step", "Read ingredients", or "Start timer for 5 minutes".');
    } catch {
      setLastFeedback('Could not start microphone listener.');
      setIsListening(false);
    }
  }, [processTranscript]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  return {
    isListening,
    isSupported,
    lastTranscript,
    lastFeedback,
    toggleListening,
    stopListening,
    triggerSimulatedCommand: processTranscript,
  };
}
