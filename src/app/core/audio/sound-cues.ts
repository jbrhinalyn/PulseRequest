import {
  allCrystalsActive,
  type PuzzleAction,
  type PuzzleState,
} from '../puzzle/puzzle-state';

export type SoundCue =
  | 'ui'
  | 'start'
  | 'move'
  | 'bump'
  | 'activate'
  | 'unlock'
  | 'sequence-error'
  | 'locked'
  | 'complete'
  | 'adventure'
  | 'reset';

export interface ToneSpec {
  readonly frequency: number;
  readonly duration: number;
  readonly type: OscillatorType;
  readonly gain: number;
  readonly delay?: number;
}

/** Procedural feedback tones; no audio assets or network required. */
export const SOUND_CUES: Readonly<Record<SoundCue, readonly ToneSpec[]>> = {
  ui: [{ frequency: 660, duration: 0.07, type: 'sine', gain: 0.1 }],
  start: [
    { frequency: 440, duration: 0.09, type: 'triangle', gain: 0.12 },
    {
      frequency: 660,
      duration: 0.12,
      type: 'triangle',
      gain: 0.12,
      delay: 0.09,
    },
  ],
  move: [{ frequency: 520, duration: 0.06, type: 'sine', gain: 0.1 }],
  bump: [{ frequency: 180, duration: 0.09, type: 'square', gain: 0.05 }],
  activate: [
    { frequency: 523.25, duration: 0.1, type: 'sine', gain: 0.12 },
    {
      frequency: 783.99,
      duration: 0.14,
      type: 'sine',
      gain: 0.12,
      delay: 0.08,
    },
  ],
  unlock: [
    { frequency: 392, duration: 0.12, type: 'triangle', gain: 0.12 },
    {
      frequency: 523.25,
      duration: 0.12,
      type: 'triangle',
      gain: 0.12,
      delay: 0.1,
    },
    {
      frequency: 659.25,
      duration: 0.2,
      type: 'triangle',
      gain: 0.12,
      delay: 0.2,
    },
  ],
  'sequence-error': [
    { frequency: 233, duration: 0.14, type: 'sawtooth', gain: 0.05 },
    {
      frequency: 196,
      duration: 0.18,
      type: 'sawtooth',
      gain: 0.05,
      delay: 0.12,
    },
  ],
  locked: [
    { frequency: 160, duration: 0.1, type: 'square', gain: 0.05 },
    { frequency: 140, duration: 0.12, type: 'square', gain: 0.05, delay: 0.1 },
  ],
  complete: [
    { frequency: 523.25, duration: 0.12, type: 'triangle', gain: 0.13 },
    {
      frequency: 659.25,
      duration: 0.12,
      type: 'triangle',
      gain: 0.13,
      delay: 0.1,
    },
    {
      frequency: 783.99,
      duration: 0.12,
      type: 'triangle',
      gain: 0.13,
      delay: 0.2,
    },
    {
      frequency: 1046.5,
      duration: 0.28,
      type: 'triangle',
      gain: 0.13,
      delay: 0.3,
    },
  ],
  adventure: [
    { frequency: 523.25, duration: 0.14, type: 'triangle', gain: 0.13 },
    {
      frequency: 659.25,
      duration: 0.14,
      type: 'triangle',
      gain: 0.13,
      delay: 0.12,
    },
    {
      frequency: 783.99,
      duration: 0.14,
      type: 'triangle',
      gain: 0.13,
      delay: 0.24,
    },
    {
      frequency: 1046.5,
      duration: 0.16,
      type: 'triangle',
      gain: 0.13,
      delay: 0.36,
    },
    { frequency: 1318.5, duration: 0.4, type: 'sine', gain: 0.12, delay: 0.5 },
  ],
  reset: [
    { frequency: 392, duration: 0.1, type: 'sine', gain: 0.1 },
    { frequency: 311.13, duration: 0.14, type: 'sine', gain: 0.1, delay: 0.09 },
  ],
};

/** Maps a puzzle transition to a feedback cue; null means stay silent. */
export function cueForTransition(
  previous: PuzzleState,
  next: PuzzleState,
  action: PuzzleAction,
): SoundCue | null {
  switch (action) {
    case 'start':
      return previous.phase !== 'playing' && next.phase === 'playing'
        ? 'start'
        : null;
    case 'reset':
      return 'reset';
    case 'left':
    case 'right':
      return previous.position !== next.position ? 'move' : 'bump';
    case 'interact': {
      if (next.phase === 'complete' && previous.phase !== 'complete') {
        return 'complete';
      }
      if (!allCrystalsActive(previous) && allCrystalsActive(next)) {
        return 'unlock';
      }
      if (next.activated.length > previous.activated.length) {
        return 'activate';
      }
      if (next.message.toLowerCase().includes('incorrect')) {
        return 'sequence-error';
      }
      if (previous.position === 'exit') {
        return 'locked';
      }
      return 'ui';
    }
  }
}
