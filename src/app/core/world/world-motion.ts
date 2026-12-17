import type { SignalState } from '../signals/signal-engine';

export interface WorldMotion {
  readonly lift: number;
  readonly light: number;
}

export const NEUTRAL_MOTION: WorldMotion = { lift: 0, light: 1 };

function unit(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.5;
}

/** Animation only: no physiological data, targets or scoring. */
export function targetMotion(
  state: SignalState,
  reducedMotion: boolean,
): WorldMotion {
  if (reducedMotion || state.sample === null) {
    return NEUTRAL_MOTION;
  }
  return {
    lift: (unit(state.sample.rhythm) - 0.5) * 0.4,
    light: 0.8 + unit(state.sample.ambient) * 0.4,
  };
}

export function advanceMotion(
  current: WorldMotion,
  target: WorldMotion,
  deltaMs: number,
): WorldMotion {
  const elapsed = Number.isFinite(deltaMs)
    ? Math.min(100, Math.max(0, deltaMs))
    : 0;
  const weight = 1 - Math.exp(-elapsed / 180);
  return {
    lift: current.lift + (target.lift - current.lift) * weight,
    light: current.light + (target.light - current.light) * weight,
  };
}
