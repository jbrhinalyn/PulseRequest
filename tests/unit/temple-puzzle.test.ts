import { describe, expect, it } from 'vitest';
import {
  allCrystalsActive,
  initialPuzzle,
  transition,
  type PuzzleAction,
} from '../../src/app/core/puzzle/puzzle-state';

function run(...actions: PuzzleAction[]) {
  return actions.reduce(transition, initialPuzzle(2));
}

const solution: PuzzleAction[] = [
  'start',
  'right',
  'interact',
  'left',
  'interact',
  'right',
  'right',
  'interact',
];

describe('temple puzzle', () => {
  it('starts with an accessible clue and rejects the wrong first rune', () => {
    const state = run('start');
    expect(state.message).toContain('fewest to most sides');
    const wrong = transition(state, 'interact');
    expect(wrong.activated).toEqual([]);
    expect(wrong.message).toContain('Incorrect sequence');
    expect(wrong.position).toBe('west');
    expect(wrong.phase).toBe('playing');
  });

  it('clears an incomplete sequence after a wrong rune without penalties', () => {
    const state = run('start', 'right', 'interact', 'right');
    expect(state.activated).toEqual(['center']);
    const wrong = transition(state, 'interact');
    expect(wrong.activated).toEqual([]);
    expect(wrong.position).toBe('east');
    expect(state.activated).toEqual(['center']);
    const retry = transition(wrong, 'left');
    expect(transition(retry, 'interact').activated).toEqual(['center']);
  });

  it('rejects a duplicate rune during an incomplete sequence', () => {
    const state = run('start', 'right', 'interact', 'interact');
    expect(state.activated).toEqual([]);
    expect(state.message).toContain('Incorrect sequence');
  });

  it('keeps the exit locked until the exact order is solved', () => {
    const locked = run('start', 'right', 'right', 'right');
    expect(locked.position).toBe('east');
    expect(locked.message).toContain('Exit locked');
    const solved = run(...solution);
    expect(solved.activated).toEqual(['center', 'west', 'east']);
    expect(allCrystalsActive(solved)).toBe(true);
    const repeated = transition(solved, 'interact');
    expect(repeated.activated).toEqual(solved.activated);
    expect(solved.phase).toBe('playing');
  });

  it('completes only at the portal and clears state on replay or reset', () => {
    const exit = run(...solution, 'right');
    expect(exit.phase).toBe('playing');
    const complete = transition(exit, 'interact');
    expect(complete.message).toBe('Forgotten Temple complete!');
    expect(complete.phase).toBe('complete');
    expect(transition(complete, 'start')).toEqual(run('start'));
    expect(transition(complete, 'reset')).toEqual(initialPuzzle(2));
  });
});
