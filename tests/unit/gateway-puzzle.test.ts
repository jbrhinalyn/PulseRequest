import { describe, expect, it } from 'vitest';
import {
  allCrystalsActive,
  initialPuzzle,
  transition,
  type PuzzleAction,
} from '../../src/app/core/puzzle/puzzle-state';

function run(...actions: PuzzleAction[]) {
  return actions.reduce(transition, initialPuzzle(3));
}

const solution: PuzzleAction[] = [
  'start',
  'interact',
  'right',
  'right',
  'interact',
  'left',
  'interact',
];

describe('celestial gateway puzzle', () => {
  it('offers a text clue and clears only alignment on a wrong choice', () => {
    const start = run('start');
    expect(start.message).toContain('2, 3, 5');
    const first = transition(start, 'interact');
    const wrong = transition(transition(first, 'right'), 'interact');
    expect(first.activated).toEqual(['west']);
    expect(wrong.activated).toEqual([]);
    expect(wrong.position).toBe('center');
    expect(wrong.phase).toBe('playing');
    expect(wrong.message).toContain('Incorrect alignment');
    expect(run('start', 'interact', 'interact').activated).toEqual([]);
  });

  it('requires all ordered constellations before entering the gateway', () => {
    const locked = run('start', 'right', 'right', 'right');
    expect(locked.position).toBe('east');
    expect(locked.message).toContain('Exit locked');
    const aligned = run(...solution);
    expect(aligned.activated).toEqual(['west', 'east', 'center']);
    expect(allCrystalsActive(aligned)).toBe(true);
    expect(aligned.phase).toBe('playing');
    expect(transition(aligned, 'interact').activated).toEqual(
      aligned.activated,
    );
    const exit = run(...solution, 'right', 'right');
    expect(exit.position).toBe('exit');
    expect(exit.phase).toBe('playing');
    const complete = transition(exit, 'interact');
    expect(complete.phase).toBe('complete');
    expect(complete.message).toBe('Celestial Gateway complete!');
    expect(transition(complete, 'start')).toEqual(run('start'));
    expect(transition(complete, 'reset')).toEqual(initialPuzzle(3));
  });
});
