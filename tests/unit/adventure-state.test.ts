import { describe, expect, it } from 'vitest';
import {
  initialAdventure,
  play,
  selectLevel,
} from '../../src/app/core/puzzle/adventure-state';
import type { PuzzleAction } from '../../src/app/core/puzzle/puzzle-state';

const actions: readonly PuzzleAction[] = [
  'start',
  'interact',
  'right',
  'interact',
  'right',
  'interact',
  'right',
  'interact',
];

function finish(state = initialAdventure()) {
  return actions.reduce(play, state);
}

describe('adventure progression', () => {
  it('starts with only Rhythm Bridge unlocked', () => {
    const state = initialAdventure();
    expect(state.unlocked).toBe(0);
    expect(state.puzzle.levelIndex).toBe(0);
    for (const index of [-1, 0, 1, 2, NaN, 0.5]) {
      expect(selectLevel(state, index)).toBe(state);
    }
  });

  it('unlocks the forest only after portal completion', () => {
    const state = actions.slice(0, -1).reduce(play, initialAdventure());
    expect(state.puzzle.position).toBe('exit');
    expect(state.unlocked).toBe(0);
    const completed = play(state, 'interact');
    expect(completed.unlocked).toBe(1);
    expect(selectLevel(completed, 1).puzzle).toMatchObject({
      levelIndex: 1,
      phase: 'ready',
      activated: [],
      position: 'west',
    });
  });

  it('completes the forest and preserves unlocks across replay and reset', () => {
    const forest = selectLevel(finish(), 1);
    const complete = finish(forest);
    expect(complete.puzzle.message).toBe('Living Forest complete!');
    expect(complete.unlocked).toBe(2);
    expect(play(complete, 'start').puzzle.levelIndex).toBe(1);
    expect(play(complete, 'reset').unlocked).toBe(2);
    const bridge = selectLevel(complete, 0);
    expect(bridge.puzzle.activated).toEqual([]);
    expect(bridge.unlocked).toBe(2);
    expect(selectLevel(bridge, 1).puzzle.phase).toBe('ready');
  });

  it('unlocks the temple only after completing the forest portal', () => {
    const forest = selectLevel(finish(), 1);
    const atExit = actions.slice(0, -1).reduce(play, forest);
    expect(selectLevel(atExit, 2)).toBe(atExit);
    const completed = play(atExit, 'interact');
    const temple = selectLevel(completed, 2);
    expect(temple.puzzle.levelIndex).toBe(2);
    expect(temple.puzzle.phase).toBe('ready');
    expect(temple.puzzle.activated).toEqual([]);
  });
});
