import { useCallback, useEffect, useRef, useState } from "react";
import { newId } from "../../shared/lib/id";
import { sendFocus } from "./focusQueue";
import * as timer from "./timer";
import type { TimerState } from "./timer";

export const POMODORO_STORAGE_KEY = "chiaro.pomodoro";

function load(): TimerState {
  try {
    const saved = JSON.parse(window.localStorage.getItem(POMODORO_STORAGE_KEY) ?? "") as TimerState;
    if (saved.phase in timer.DURATIONS && typeof saved.remaining === "number") {
      // A focus already running when this version arrived has no id yet.
      const unnamed = saved.phase === "focus" && saved.endsAt !== null && !saved.focusId;
      return unnamed ? { ...saved, focusId: newId() } : saved;
    }
  } catch {
    // Nothing saved yet, or storage is unavailable.
  }
  return timer.initialState;
}

function beep(audio: AudioContext) {
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.frequency.value = 880;
  volume.gain.setValueAtTime(0.15, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.8);
  tone.connect(volume).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 0.8);
}

interface PomodoroOptions {
  userId: string;
  projectId: string | null;
  onFocusSaved: () => void;
}

export function usePomodoro({ userId, projectId, onFocusSaved }: PomodoroOptions) {
  const [state, setState] = useState(load);
  const [now, setNow] = useState(() => Date.now());
  const audio = useRef<AudioContext | null>(null);
  const running = state.endsAt !== null;

  useEffect(() => {
    try {
      window.localStorage.setItem(POMODORO_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The timer still works, it just will not survive a reload.
    }
  }, [state]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [running]);

  // Retries what could not be sent before.
  useEffect(() => {
    const retry = () => {
      void sendFocus(userId).then((saved) => saved && onFocusSaved());
    };
    retry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [onFocusSaved, userId]);

  useEffect(() => {
    if (state.endsAt !== null && now >= state.endsAt) {
      if (audio.current) beep(audio.current);
      if (state.phase === "focus" && state.focusId) {
        void sendFocus(userId, {
          id: state.focusId,
          project_id: state.projectId ?? null,
          seconds: timer.stageLength(state) / 1000,
          ended_at: new Date(state.endsAt).toISOString(),
        }).then((saved) => saved && onFocusSaved());
      }
      setState(timer.advance(state, true));
    }
  }, [now, onFocusSaved, state, userId]);

  const toggle = useCallback(() => {
    // Browsers only allow sound after a click, so the audio context is created here.
    if (!audio.current && "AudioContext" in window) audio.current = new AudioContext();
    const current = Date.now();
    setNow(current);
    setState((s) =>
      s.endsAt === null ? timer.start(s, current, projectId) : timer.pause(s, current),
    );
  }, [projectId]);

  return {
    phase: state.phase,
    running,
    left: timer.timeLeft(state, now),
    focusDone: state.focusDone,
    total: timer.stageLength(state),
    started: timer.hasStarted(state),
    minutes: {
      focus: timer.minutesOf(state, "focus"),
      shortBreak: timer.minutesOf(state, "shortBreak"),
      longBreak: timer.minutesOf(state, "longBreak"),
    },
    setMinutes: useCallback(
      (phase: timer.Phase, value: number) => setState((s) => timer.setMinutes(s, phase, value)),
      [],
    ),
    toggle,
    reset: useCallback(() => setState(timer.reset), []),
    skip: useCallback(() => setState((s) => timer.advance(s, false)), []),
  };
}
