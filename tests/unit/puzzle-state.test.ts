import { describe, expect, it } from 'vitest';
import {
  initialPuzzle,
  isComplete,
  transition,
} from '../../src/app/core/puzzle/puzzle-state';

describe('puzzle state', () => {
  it('starts at the west island with no activated crystals', () => {
    const state = initialPuzzle();
    expect(state.position).toBe('west');
    expect(state.activated).toEqual([]);
    expect(isComplete(state)).toBe(false);
  });

  it('blocks both outer boundaries and moves only to adjacent islands', () => {
    const start = initialPuzzle();
    const blocked = transition(start, 'left');
    expect(blocked.position).toBe('west');
    expect(blocked.message).toContain('Boundary reached');
    const center = transition(start, 'right');
    expect(center.position).toBe('center');
    const east = transition(center, 'right');
    expect(east.position).toBe('east');
    expect(transition(east, 'right').position).toBe('east');
    expect(transition(east, 'left').position).toBe('center');
    expect(transition(center, 'left').position).toBe('west');
  });

  it('activates only the current crystal without mutating the prior state', () => {
    const start = initialPuzzle();
    const active = transition(start, 'interact');
    expect(start.activated).toEqual([]);
    expect(active.activated).toEqual(['west']);
    const repeated = transition(active, 'interact');
    expect(repeated.activated).toEqual(['west']);
    expect(repeated.message).toContain('already active');
  });

  it('allows activation in any order and completes only after all three', () => {
    let state = transition(initialPuzzle(), 'right');
    state = transition(state, 'interact');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    expect(isComplete(state)).toBe(false);
    state = transition(state, 'left');
    state = transition(state, 'left');
    state = transition(state, 'interact');
    expect(isComplete(state)).toBe(true);
    expect(state.activated).toEqual(['center', 'east', 'west']);
    expect(state.message).toContain('Puzzle complete');
    expect(transition(state, 'right')).toBe(state);
    expect(transition(state, 'interact')).toBe(state);
  });

  it('resets position, progress and completion', () => {
    let state = initialPuzzle();
    state = transition(state, 'interact');
    state = transition(state, 'right');
    expect(transition(state, 'reset')).toEqual(initialPuzzle());
    state = transition(state, 'interact');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    expect(isComplete(state)).toBe(true);
    expect(transition(state, 'reset')).toEqual(initialPuzzle());
  });

  it('creates independent initial sessions', () => {
    const first = initialPuzzle();
    const second = initialPuzzle();
    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    expect(first.activated).not.toBe(second.activated);
  });
});
