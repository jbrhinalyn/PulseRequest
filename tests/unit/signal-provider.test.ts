import { describe, expect, it } from 'vitest';
import {
  isValidSignal,
  MAX_SAMPLE_AGE_MS,
  smoothSignal,
  type ValidSignal,
} from '../../src/app/core/signals/signal-provider';
import { SimulatedSignalProvider } from '../../src/app/core/signals/simulated-signal-provider';

function sample(timestamp = 1000): ValidSignal {
  return {
    source: 'simulation',
    quality: 'valid',
    timestamp,
    rhythm: 0.25,
    ambient: 0.75,
  };
}

describe('signal validation', () => {
  it('accepts fresh synthetic samples and channel boundaries', () => {
    expect(isValidSignal(sample(), 1000)).toBe(true);
    expect(isValidSignal({ ...sample(), rhythm: 0, ambient: 1 }, 1000)).toBe(
      true,
    );
    expect(isValidSignal(sample(), 1000 + MAX_SAMPLE_AGE_MS)).toBe(true);
  });

  it('rejects missing, malformed, non-synthetic and unready samples', () => {
    for (const value of [
      null,
      undefined,
      {},
      { ...sample(), source: 'live' },
      { ...sample(), quality: 'pending' },
      { ...sample(), quality: 'invalid' },
      { ...sample(), rhythm: null },
      { ...sample(), ambient: '0.5' },
    ]) {
      expect(isValidSignal(value, 1000)).toBe(false);
    }
  });

  it('rejects non-finite and out-of-range channels', () => {
    for (const value of [NaN, Infinity, -Infinity, -0.1, 1.1]) {
      expect(isValidSignal({ ...sample(), rhythm: value }, 1000)).toBe(false);
      expect(isValidSignal({ ...sample(), ambient: value }, 1000)).toBe(
        false,
      );
    }
  });

  it('rejects stale, future, repeated and out-of-order timestamps', () => {
    expect(isValidSignal(sample(), 1000 + MAX_SAMPLE_AGE_MS + 1)).toBe(false);
    expect(isValidSignal(sample(1001), 1000)).toBe(false);
    expect(isValidSignal(sample(1000), 1000, 1000)).toBe(false);
    expect(isValidSignal(sample(999), 1000, 1000)).toBe(false);
    expect(isValidSignal(sample(NaN), 1000)).toBe(false);
    expect(isValidSignal(sample(-1), 1000)).toBe(false);
    expect(isValidSignal(sample(), NaN)).toBe(false);
  });

  it('smooths only channels while preserving the current timestamp', () => {
    const result = smoothSignal(
      { ...sample(), rhythm: 0, ambient: 1 },
      { ...sample(1250), rhythm: 1, ambient: 0 },
    );
    expect(result).toEqual({ ...sample(1250), rhythm: 0.25, ambient: 0.75 });
  });
});

describe('deterministic simulator', () => {
  it('produces identical bounded samples for identical elapsed time', () => {
    const first = new SimulatedSignalProvider();
    const second = new SimulatedSignalProvider();
    first.start(1000);
    second.start(1000);
    for (let now = 1000; now <= 10000; now += 250) {
      expect(first.read(now)).toEqual(second.read(now));
      expect(isValidSignal(first.read(now), now)).toBe(true);
    }
  });

  it('does not produce samples outside a started session', () => {
    const provider = new SimulatedSignalProvider();
    expect(provider.read(0)).toBeNull();
    provider.start(1000);
    expect(provider.read(999)).toBeNull();
    const initial = provider.read(1000);
    provider.start(1250);
    expect(provider.read(1000)).toEqual(initial);
    provider.stop();
    expect(provider.read(1500)).toBeNull();
    provider.start(2000);
    expect(provider.read(2000)).toEqual({ ...initial, timestamp: 2000 });
  });
});
