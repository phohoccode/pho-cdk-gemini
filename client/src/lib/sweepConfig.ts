import * as React from 'react';
import { flushSync } from 'react-dom';
import {
  SWEEP,
  sweepFrom,
  sweepPage,
  warmSweep,
  type SweepFrom,
} from '@/components/liquid-glass/glass-sweep';

/**
 * Modern Liquid Glass wave colours (back of wake -> front crest).
 * Deep indigo -> electric blue -> vibrant cyan -> pale ice glow.
 */
export const LIQUID_WAVE_COLORS = [
  '#1e1b4b',
  '#2563eb',
  '#38bdf8',
  '#a5f3fc',
] as const;

/**
 * Snappy sweep timing (~1s total) to avoid sluggish page turns while preserving
 * the signature lean + liquid wave reveal.
 */
export const LIQUID_SWEEP_TUNE: Partial<typeof SWEEP> = {
  gather: 360,
  snap: 220,
  release: 240,
  run: 980,
  soft: 1.0,
  dusk: 0.07,
  edge: 20,
};

/**
 * Soft-dissolve sweep tuning for Light <-> Dark theme turns (~0.8s, no hard seam).
 */
export const THEME_SWEEP_TUNE: Partial<typeof SWEEP> = {
  gather: 200,
  hold: 0.72,
  strike: 0.72,
  snap: 160,
  release: 180,
  run: 820,
  tight: 26,
  curve: 0.14,
  alpha: 1.05,
  brightness: 1.15,
  dim: 1.15,
  swell: 0.15,
  tones: 0,
  soft: 1.2,
  dusk: 0.08,
  edge: 0,
};

export function configureLiquidSweepDefaults(): void {
  SWEEP.colors = [...LIQUID_WAVE_COLORS];
  Object.assign(SWEEP, LIQUID_SWEEP_TUNE);
}

let sweepWarmed = false;

/**
 * Pre-compiles sweep shaders & initial lean texture once per session during
 * true browser idle time so the first sweep trigger runs smoothly without
 * competing with initial load or immediate CDK typing/pasting.
 */
export function useWarmSweep(
  controlId?: string,
  from: SweepFrom = 'center'
): void {
  React.useEffect(() => {
    if (sweepWarmed) return;
    let cleanup: (() => void) | undefined;
    let idleId: number | undefined;
    const win = window as Window & {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number }
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const runWarm = () => {
      if (sweepWarmed) return;
      sweepWarmed = true;
      const control = controlId
        ? document.getElementById(controlId) ?? undefined
        : undefined;
      cleanup = warmSweep(control, from);
    };

    const timer = window.setTimeout(() => {
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(runWarm, { timeout: 2000 });
      } else {
        runWarm();
      }
    }, 2500);

    return () => {
      window.clearTimeout(timer);
      if (idleId !== undefined && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      cleanup?.();
    };
  }, [controlId, from]);
}

/**
 * Plays a full-screen Liquid Glass sweep transition across a major view change.
 * Falls back immediately to executing `change` when View Transitions, WebGL2,
 * or reduced motion disables the visual wave.
 */
export function runPageSweep(options: {
  control?: Element | null;
  from?: SweepFrom;
  work?: Promise<unknown>;
  change: () => void;
}): void {
  const { control, from = 'center', work = Promise.resolve(), change } = options;
  const flushedChange = () => {
    flushSync(() => {
      change();
    });
  };

  if (control) {
    const origin = sweepFrom(control, from);
    const played = sweepPage({
      ...origin,
      colors: LIQUID_WAVE_COLORS,
      tune: LIQUID_SWEEP_TUNE,
      work,
      change: flushedChange,
    });
    if (played) return;
  }

  void work.then(flushedChange, flushedChange);
}

/**
 * Soft-dissolve Liquid Glass wave transition for Dark <-> Light theme toggles.
 */
export function runThemeSweep(options: {
  control?: Element | null;
  change: () => void;
}): void {
  const { control, change } = options;
  const flushedChange = () => {
    flushSync(() => {
      change();
    });
  };

  if (control) {
    const played = sweepPage({
      ...sweepFrom(control, 'top'),
      colors: null,
      tune: THEME_SWEEP_TUNE,
      work: Promise.resolve(),
      change: flushedChange,
    });
    if (played) return;
  }

  flushedChange();
}
