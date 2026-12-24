import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SignalEngine,
  type SignalState,
} from '../../src/app/core/signals/signal-engine';
import {
  SAMPLE_INTERVAL_MS,
  type SignalProvider,
  type ValidSignal,
} from '../../src/app/core/signals/signal-provider';

function frame(now: number, rhythm = 0.25): ValidSignal {
  return {
    source: 'simulation',
    quality: 'valid',
    timestamp: now,
    rhythm,
    ambient: 0.5,
  };
}

function provider(): SignalProvider {
  return {
    start: vi.fn(),
    read: vi.fn((now: number) => frame(now)),
    stop: vi.fn(),
  };
}

describe('signal engine', () => {
  let primary: SignalProvider;
  let fallback: SignalProvider;
  let publish: (state: SignalState) => void;
  let engine: SignalEngine;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(10000);
    primary = provider();
    fallback = provider();
    publish = vi.fn();
    engine = new SignalEngine(publish, primary, fallback, Date.now);
  });

  afterEach(() => {
    engine.stop();
    vi.useRealTimers();
  });

  it('starts one timer, publishes immediately and stops both providers', () => {
    engine.start();
    engine.start();
    expect(primary.start).toHaveBeenCalledTimes(1);
    expect(fallback.start).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);
    expect(publish).toHaveBeenLastCalledWith({
      mode: 'primary',
      sample: frame(10000),
    });
    vi.advanceTimersByTime(SAMPLE_INTERVAL_MS);
    expect(primary.read).toHaveBeenCalledTimes(2);
    engine.stop();
    engine.stop();
    expect(primary.stop).toHaveBeenCalledTimes(1);
    expect(fallback.stop).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    expect(publish).toHaveBeenLastCalledWith({ mode: 'idle', sample: null });
    vi.advanceTimersByTime(1000);
    expect(primary.read).toHaveBeenCalledTimes(2);
  });

  it('smooths fresh primary samples and resets smoothing on restart', () => {
    engine.start();
    vi.mocked(primary.read).mockImplementation((now) => frame(now, 1));
    vi.advanceTimersByTime(SAMPLE_INTERVAL_MS);
    expect(publish).toHaveBeenLastCalledWith({
      mode: 'primary',
      sample: frame(10250, 0.4375),
    });
    engine.stop();
    engine.start();
    expect(publish).toHaveBeenLastCalledWith({
      mode: 'primary',
      sample: frame(10250, 1),
    });
  });

  it('falls back on missing data and recovers without cross-source smoothing', () => {
    engine.start();
    vi.mocked(primary.read).mockReturnValue(null);
    vi.mocked(fallback.read).mockImplementation((now) => frame(now, 1));
    vi.advanceTimersByTime(SAMPLE_INTERVAL_MS);
    expect(publish).toHaveBeenLastCalledWith({
      mode: 'fallback',
      sample: frame(10250, 1),
    });
    vi.mocked(primary.read).mockImplementation((now) => frame(now, 0));
    vi.advanceTimersByTime(SAMPLE_INTERVAL_MS);
    expect(publish).toHaveBeenLastCalledWith({
      mode: 'primary',
      sample: frame(10500, 0),
    });
  });

  it('falls back on stale, repeated and invalid samples', () => {
    engine.start();
    for (const sample of [frame(1), frame(10000), frame(10500, NaN)]) {
      vi.mocked(primary.read).mockReturnValue(sample);
      vi.advanceTimersByTime(SAMPLE_INTERVAL_MS);
      expect(publish).toHaveBeenLastCalledWith({
        mode: 'fallback',
        sample: frame(Date.now()),
      });
    }
  });

  it('handles provider exceptions and clears unavailable output', () => {
    engine.start();
    vi.mocked(primary.read).mockImplementation(() => {
      throw new Error('primary failed');
    });
    vi.mocked(fallback.read).mockReturnValue(null);
    vi.advanceTimersByTime(SAMPLE_INTERVAL_MS);
    expect(publish).toHaveBeenLastCalledWith({
      mode: 'unavailable',
      sample: null,
    });
    vi.mocked(fallback.read).mockImplementation((now) => frame(now));
    vi.advanceTimersByTime(SAMPLE_INTERVAL_MS);
    expect(publish).toHaveBeenLastCalledWith({
      mode: 'fallback',
      sample: frame(10500),
    });
  });

  it('survives repeated start and stop cycles without leaking timers', () => {
    for (let cycle = 0; cycle < 4; cycle++) {
      engine.start();
      vi.advanceTimersByTime(SAMPLE_INTERVAL_MS);
      engine.stop();
    }
    expect(primary.start).toHaveBeenCalledTimes(4);
    expect(primary.stop).toHaveBeenCalledTimes(4);
    expect(fallback.stop).toHaveBeenCalledTimes(4);
    expect(vi.getTimerCount()).toBe(0);
    expect(publish).toHaveBeenLastCalledWith({ mode: 'idle', sample: null });
  });

  it('uses fallback when primary start fails and still cleans up both', () => {
    vi.mocked(primary.start).mockImplementation(() => {
      throw new Error('start failed');
    });
    vi.mocked(primary.stop).mockImplementation(() => {
      throw new Error('stop failed');
    });
    engine.start();
    expect(publish).toHaveBeenLastCalledWith({
      mode: 'fallback',
      sample: frame(10000),
    });
    expect(primary.read).not.toHaveBeenCalled();
    engine.stop();
    expect(fallback.stop).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
});
