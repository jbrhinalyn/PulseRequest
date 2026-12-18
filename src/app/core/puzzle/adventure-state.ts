import { LEVELS } from './levels';
import {
  initialPuzzle,
  isComplete,
  transition,
  type PuzzleAction,
  type PuzzleState,
} from './puzzle-state';

export interface AdventureState {
  readonly puzzle: PuzzleState;
  readonly unlocked: number;
  readonly completed: boolean;
}

export function initialAdventure(): AdventureState {
  return { puzzle: initialPuzzle(), unlocked: 0, completed: false };
}

export function play(
  state: AdventureState,
  action: PuzzleAction,
): AdventureState {
  const puzzle = transition(state.puzzle, action);
  const unlocked = isComplete(puzzle)
    ? Math.max(
        state.unlocked,
        Math.min(puzzle.levelIndex + 1, LEVELS.length - 1),
      )
    : state.unlocked;
  return {
    puzzle,
    unlocked,
    completed:
      state.completed ||
      (isComplete(puzzle) && puzzle.levelIndex === LEVELS.length - 1),
  };
}

export function selectLevel(
  state: AdventureState,
  index: number,
): AdventureState {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= LEVELS.length ||
    index > state.unlocked ||
    index === state.puzzle.levelIndex
  ) {
    return state;
  }
  return { ...state, puzzle: initialPuzzle(index) };
}
