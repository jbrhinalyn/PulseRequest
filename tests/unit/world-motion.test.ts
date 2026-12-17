import { describe, expect, it } from 'vitest';
import type { SignalState } from '../../src/app/core/signals/signal-engine';
import {
  advanceMotion,
  NEUTRAL_MOTION,
  targetMotion,
} from '../../src/app/core/world/world-motion';

const active: SignalState = {
  mode: 'primary',
  sample: {
    source: 'simulation',
    quality: 'valid',
    timestamp: 1000,
    rhythm: 1,
    ambient: 0,
  },
};

describe('world animation', () => {
  it('maps synthetic channels to bounded visual parameters', () => {
    expect(targetMotion(active, false)).toEqual({ lift: 0.2, light: 0.8 });
    expect(targetMotion({ ...active, mode: 'fallback' }, false)).toEqual(
      targetMotion(active, false),
    );
  });

  it('uses a neutral static state for reduced motion or missing samples', () => {
    expect(targetMotion(active, true)).toEqual(NEUTRAL_MOTION);
    expect(targetMotion({ mode: 'idle', sample: null }, false)).toEqual(
      NEUTRAL_MOTION,
    );
    expect(targetMotion({ mode: 'unavailable', sample: null }, false)).toEqual(
      NEUTRAL_MOTION,
    );
  });

  it('bounds frame interpolation and never overshoots', () => {
    const target = targetMotion(active, false);
    const next = advanceMotion(NEUTRAL_MOTION, target, 16);
    expect(next.lift).toBeGreaterThan(0);
    expect(next.lift).toBeLessThan(target.lift);
    expect(advanceMotion(NEUTRAL_MOTION, target, 10000)).toEqual(
      advanceMotion(NEUTRAL_MOTION, target, 100),
    );
    expect(advanceMotion(NEUTRAL_MOTION, target, -1)).toEqual(NEUTRAL_MOTION);
  });
});
