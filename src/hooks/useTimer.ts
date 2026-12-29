// Chronos bases sur requestAnimationFrame : compte a rebours (chase) et
// chronometre croissant (speedrun), avec pause et reprise.

import { useCallback, useEffect, useRef, useState } from "react";
import { formatDurationMs } from "../lib/format";

export interface CountdownTimer {
  remainingMs: number;
  targetEpoch: number | null;
  running: boolean;
  paused: boolean;
  start: (durationMs: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

// Compte a rebours : targetEpoch fixe, temps restant recalcule a chaque
// image. La pause conserve le temps restant, la reprise recale l'echeance.
export function useCountdownTimer(onTimeUp: () => void): CountdownTimer {
  const [remainingMs, setRemainingMs] = useState(0);
  const [targetEpoch, setTargetEpoch] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const targetRef = useRef<number | null>(null);
  const pausedRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  const callbackRef = useRef(onTimeUp);
  callbackRef.current = onTimeUp;

  useEffect(() => {
    let rafId = 0;
    const tick = (): void => {
      if (!runningRef.current || targetRef.current === null) {
        return;
      }
      const remaining = targetRef.current - Date.now();
      if (remaining <= 0) {
        setRemainingMs(0);
        setRunning(false);
        runningRef.current = false;
        setTargetEpoch(null);
        targetRef.current = null;
        callbackRef.current();
        return;
      }
      setRemainingMs(remaining);
      rafId = requestAnimationFrame(tick);
    };
    if (running) {
      rafId = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(rafId);
  }, [running]);

  const start = useCallback((durationMs: number) => {
    const target = Date.now() + durationMs;
    targetRef.current = target;
    pausedRef.current = null;
    setTargetEpoch(target);
    setRemainingMs(durationMs);
    setPaused(false);
    setRunning(true);
    runningRef.current = true;
  }, []);

  const pause = useCallback(() => {
    if (!runningRef.current || targetRef.current === null) {
      return;
    }
    pausedRef.current = targetRef.current - Date.now();
    runningRef.current = false;
    setRunning(false);
    setPaused(true);
  }, []);

  const resume = useCallback(() => {
    if (pausedRef.current === null) {
      return;
    }
    const target = Date.now() + pausedRef.current;
    targetRef.current = target;
    pausedRef.current = null;
    setTargetEpoch(target);
    setPaused(false);
    setRunning(true);
    runningRef.current = true;
  }, []);

  const stop = useCallback(() => {
    targetRef.current = null;
    pausedRef.current = null;
    runningRef.current = false;
    setRunning(false);
    setPaused(false);
    setTargetEpoch(null);
    setRemainingMs(0);
  }, []);

  return { remainingMs, targetEpoch, running, paused, start, pause, resume, stop };
}

export interface Stopwatch {
  elapsedMs: number;
  running: boolean;
  paused: boolean;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
}

// Chronometre croissant : temps accumule + temps ecoule depuis la reprise.
export function useStopwatch(): Stopwatch {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const startRef = useRef<number | null>(null);
  const accumulatedRef = useRef(0);
  const runningRef = useRef(false);

  useEffect(() => {
    let rafId = 0;
    const tick = (): void => {
      if (!runningRef.current || startRef.current === null) {
        return;
      }
      setElapsedMs(accumulatedRef.current + (Date.now() - startRef.current));
      rafId = requestAnimationFrame(tick);
    };
    if (running) {
      rafId = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(rafId);
  }, [running]);

  const start = useCallback(() => {
    accumulatedRef.current = 0;
    startRef.current = Date.now();
    setElapsedMs(0);
    setPaused(false);
    setRunning(true);
    runningRef.current = true;
  }, []);

  const pause = useCallback(() => {
    if (!runningRef.current || startRef.current === null) {
      return;
    }
    accumulatedRef.current += Date.now() - startRef.current;
    startRef.current = null;
    runningRef.current = false;
    setRunning(false);
    setPaused(true);
  }, []);

  const resume = useCallback(() => {
    startRef.current = Date.now();
    setPaused(false);
    setRunning(true);
    runningRef.current = true;
  }, []);

  const reset = useCallback(() => {
    startRef.current = null;
    accumulatedRef.current = 0;
    runningRef.current = false;
    setRunning(false);
    setPaused(false);
    setElapsedMs(0);
  }, []);

  return { elapsedMs, running, paused, start, pause, resume, reset };
}

// Texte d'un compte a rebours au format mm:ss.cs.
export function formatTimer(ms: number): string {
  return formatDurationMs(ms);
}
