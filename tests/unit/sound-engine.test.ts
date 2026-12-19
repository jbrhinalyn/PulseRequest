import { describe, expect, it, vi } from 'vitest';
import { SoundEngine } from '../../src/app/core/audio/sound-engine';

interface FakeParam {
  setValueAtTime: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
}

interface FakeOscillator {
  type: OscillatorType;
  frequency: FakeParam;
  connect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

interface FakeGain {
  gain: FakeParam;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

function fakeContext(state: AudioContextState = 'running') {
  const oscillators: FakeOscillator[] = [];
  const gains: FakeGain[] = [];
  const context = {
    state,
    currentTime: 2,
    destination: { id: 'destination' },
    resume: vi.fn(() => Promise.resolve()),
    close: vi.fn(() => Promise.resolve()),
    createOscillator: () => {
      const oscillator: FakeOscillator = {
        type: 'sine',
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        disconnect: vi.fn(),
      };
      oscillators.push(oscillator);
      return oscillator;
    },
    createGain: () => {
      const gain: FakeGain = {
        gain: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      gains.push(gain);
      return gain;
    },
  } as unknown as AudioContext;
  return { context, oscillators, gains };
}

describe('SoundEngine', () => {
  it('stays silent and never opens a context while disabled', () => {
    const factory = vi.fn(() => fakeContext().context);
    const engine = new SoundEngine(factory, () => false);
    engine.cue('move');
    engine.cue('complete');
    expect(factory).not.toHaveBeenCalled();
  });

  it('schedules procedural tones through the audio graph', () => {
    const { context, oscillators, gains } = fakeContext();
    const factory = vi.fn(() => context);
    const engine = new SoundEngine(factory, () => true);
    engine.cue('move');
    expect(factory).toHaveBeenCalledTimes(1);
    expect(oscillators).toHaveLength(1);
    const [oscillator] = oscillators;
    expect(oscillator.frequency.setValueAtTime).toHaveBeenCalledWith(520, 2);
    expect(oscillator.connect).toHaveBeenCalledWith(gains[0]);
    expect(gains[0].connect).toHaveBeenCalledWith(context.destination);
    expect(oscillator.start).toHaveBeenCalledWith(2);
    expect(oscillator.stop).toHaveBeenCalled();
  });

  it('reuses one context across cues', () => {
    const { context } = fakeContext();
    const factory = vi.fn(() => context);
    const engine = new SoundEngine(factory);
    engine.cue('ui');
    engine.cue('activate');
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('resumes a suspended context inside the user gesture', () => {
    const { context } = fakeContext('suspended');
    const engine = new SoundEngine(() => context);
    engine.cue('start');
    expect(context.resume).toHaveBeenCalledTimes(1);
  });

  it('degrades silently when audio is unavailable', () => {
    const factory = vi.fn(() => null);
    const engine = new SoundEngine(factory);
    expect(() => {
      engine.cue('move');
      engine.cue('move');
    }).not.toThrow();
    expect(factory).toHaveBeenCalledTimes(1);

    const throwing = new SoundEngine(() => {
      throw new Error('no audio');
    });
    expect(() => throwing.cue('move')).not.toThrow();
  });

  it('closes the context on dispose', () => {
    const { context } = fakeContext();
    const engine = new SoundEngine(() => context);
    engine.cue('ui');
    engine.dispose();
    expect(context.close).toHaveBeenCalledTimes(1);
  });
});
