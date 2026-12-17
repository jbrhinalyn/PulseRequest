import { describe, expect, it } from 'vitest';
import {
  allCrystalsActive,
  initialPuzzle,
  isComplete,
  transition,
} from '../../src/app/core/puzzle/puzzle-state';

function started() {
  return transition(initialPuzzle(), 'start');
}

describe('puzzle state', () => {
  it('starts at the west island with no activated crystals', () => {
    const state = started();
    expect(state.position).toBe('west');
    expect(state.activated).toEqual([]);
    expect(isComplete(state)).toBe(false);
  });

  it('blocks both outer boundaries and moves only to adjacent islands', () => {
    const start = started();
    const blocked = transition(start, 'left');
    expect(blocked.position).toBe('west');
    expect(blocked.message).toContain('Boundary reached');
    const center = transition(start, 'right');
    expect(center.position).toBe('center');
    const east = transition(center, 'right');
    expect(east.position).toBe('east');
    const locked = transition(east, 'right');
    expect(locked.position).toBe('east');
    expect(locked.message).toContain('Exit locked');
    expect(transition(east, 'left').position).toBe('center');
    expect(transition(center, 'left').position).toBe('west');
  });

  it('activates only the current crystal without mutating the prior state', () => {
    const start = started();
    const active = transition(start, 'interact');
    expect(start.activated).toEqual([]);
    expect(active.activated).toEqual(['west']);
    const repeated = transition(active, 'interact');
    expect(repeated.activated).toEqual(['west']);
    expect(repeated.message).toContain('already active');
  });

  it('allows activation in any order and unlocks only after all three', () => {
    let state = transition(started(), 'right');
    state = transition(state, 'interact');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    expect(isComplete(state)).toBe(false);
    state = transition(state, 'left');
    state = transition(state, 'left');
    state = transition(state, 'interact');
    expect(allCrystalsActive(state)).toBe(true);
    expect(isComplete(state)).toBe(false);
    expect(state.activated).toEqual(['center', 'east', 'west']);
    expect(state.message).toContain('exit bridge is open');
    state = transition(state, 'right');
    state = transition(state, 'right');
    state = transition(state, 'right');
    expect(state.position).toBe('exit');
    expect(isComplete(state)).toBe(false);
    state = transition(state, 'interact');
    expect(isComplete(state)).toBe(true);
    expect(transition(state, 'right')).toBe(state);
    expect(transition(state, 'interact')).toBe(state);
  });

  it('resets position, progress and completion', () => {
    let state = started();
    state = transition(state, 'interact');
    state = transition(state, 'right');
    expect(transition(state, 'reset')).toEqual(initialPuzzle());
    state = transition(state, 'interact');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    expect(isComplete(state)).toBe(true);
    expect(transition(state, 'reset')).toEqual(initialPuzzle());
  });

  it('requires an explicit start and prevents starting twice', () => {
    const ready = initialPuzzle();
    expect(ready.phase).toBe('ready');
    expect(transition(ready, 'right')).toBe(ready);
    expect(transition(ready, 'interact')).toBe(ready);
    const playing = transition(ready, 'start');
    expect(playing.phase).toBe('playing');
    expect(transition(playing, 'start')).toBe(playing);
  });

  it('replays a completed level with a clean state', () => {
    let state = started();
    state = transition(state, 'interact');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    state = transition(state, 'right');
    expect(transition(state, 'right').position).toBe('exit');
    state = transition(state, 'interact');
    expect(isComplete(state)).toBe(true);
    expect(transition(state, 'start')).toEqual(started());
  });

  it('creates independent initial sessions', () => {
    const first = initialPuzzle();
    const second = initialPuzzle();
    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    expect(first.activated).not.toBe(second.activated);
  });
});
