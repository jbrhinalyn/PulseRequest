import { describe, expect, it } from 'vitest';
import {
  cueForTransition,
  SOUND_CUES,
  type SoundCue,
} from '../../src/app/core/audio/sound-cues';
import {
  initialPuzzle,
  transition,
  type PuzzleAction,
  type PuzzleState,
} from '../../src/app/core/puzzle/puzzle-state';

function apply(state: PuzzleState, ...actions: PuzzleAction[]): PuzzleState {
  return actions.reduce(transition, state);
}

function bridgePath(): PuzzleState[] {
  const ready = initialPuzzle();
  const playing = transition(ready, 'start');
  const west = apply(playing, 'interact');
  const center = apply(west, 'right', 'interact');
  const east = apply(center, 'right', 'interact');
  return [ready, playing, west, center, east];
}

describe('cueForTransition', () => {
  it('plays start only when leaving the ready phase', () => {
    const [ready, playing] = bridgePath();
    expect(cueForTransition(ready, playing, 'start')).toBe('start');
    expect(cueForTransition(playing, playing, 'start')).toBeNull();
  });

  it('plays move on position change and bump at boundaries', () => {
    const [, playing, , center] = bridgePath();
    expect(cueForTransition(playing, center, 'right')).toBe('move');
    const atWest = apply(playing, 'interact');
    const bumped = transition(atWest, 'left');
    expect(cueForTransition(atWest, bumped, 'left')).toBe('bump');
  });

  it('plays activate for crystals and unlock when the portal opens', () => {
    const [, , west, center, east] = bridgePath();
    expect(cueForTransition(west, center, 'interact')).toBe('activate');
    expect(east.activated).toHaveLength(3);
    expect(cueForTransition(center, east, 'interact')).toBe('unlock');
  });

  it('plays complete when the portal finishes a level', () => {
    const [, , , , east] = bridgePath();
    const atExit = apply(east, 'right');
    const done = transition(atExit, 'interact');
    expect(done.phase).toBe('complete');
    expect(cueForTransition(atExit, done, 'interact')).toBe('complete');
  });

  it('plays sequence-error for wrong runes and ui for repeats', () => {
    const temple = apply(initialPuzzle(2), 'start');
    const wrong = transition(temple, 'interact');
    expect(wrong.message).toContain('Incorrect');
    expect(cueForTransition(temple, wrong, 'interact')).toBe('sequence-error');
    const [, , west] = bridgePath();
    const again = transition(west, 'interact');
    expect(cueForTransition(west, again, 'interact')).toBe('ui');
  });

  it('plays locked when interacting with a sealed exit', () => {
    const [, playing] = bridgePath();
    const sealed: PuzzleState = { ...playing, position: 'exit' };
    const denied = transition(sealed, 'interact');
    expect(denied.phase).toBe('playing');
    expect(cueForTransition(sealed, denied, 'interact')).toBe('locked');
  });

  it('plays reset for the reset action', () => {
    const [, playing] = bridgePath();
    const reset = transition(playing, 'reset');
    expect(cueForTransition(playing, reset, 'reset')).toBe('reset');
  });
});

describe('SOUND_CUES', () => {
  it('defines at least one valid tone for every cue', () => {
    const cues = Object.keys(SOUND_CUES) as SoundCue[];
    expect(cues.length).toBeGreaterThan(0);
    for (const cue of cues) {
      const tones = SOUND_CUES[cue];
      expect(tones.length).toBeGreaterThan(0);
      for (const tone of tones) {
        expect(tone.frequency).toBeGreaterThan(0);
        expect(tone.duration).toBeGreaterThan(0);
        expect(tone.gain).toBeGreaterThan(0);
        expect(tone.gain).toBeLessThanOrEqual(1);
        expect(tone.delay ?? 0).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
