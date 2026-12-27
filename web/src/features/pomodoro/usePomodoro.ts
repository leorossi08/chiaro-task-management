import { useCallback, useEffect, useRef, useState } from "react";
import * as timer from "./timer";
import type { TimerState } from "./timer";

const STORAGE_KEY = "chiaro.pomodoro";

function load(): TimerState {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "") as TimerState;
    if (saved.phase in timer.DURATIONS && typeof saved.remaining === "number") return saved;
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

export function usePomodoro() {
  const [state, setState] = useState(load);
  const [now, setNow] = useState(() => Date.now());
  const audio = useRef<AudioContext | null>(null);
  const running = state.endsAt !== null;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The timer still works, it just will not survive a reload.
    }
  }, [state]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (state.endsAt !== null && now >= state.endsAt) {
      if (audio.current) beep(audio.current);
      setState(timer.advance(state, true));
    }
  }, [now, state]);

  const toggle = useCallback(() => {
    // Browsers only allow sound after a click, so the audio context is created here.
    if (!audio.current && "AudioContext" in window) audio.current = new AudioContext();
    const current = Date.now();
    setNow(current);
    setState((s) => (s.endsAt === null ? timer.start(s, current) : timer.pause(s, current)));
  }, []);

  return {
    phase: state.phase,
    running,
    left: timer.timeLeft(state, now),
    focusDone: state.focusDone,
    toggle,
    reset: useCallback(() => setState(timer.reset), []),
    skip: useCallback(() => setState((s) => timer.advance(s, false)), []),
  };
}
