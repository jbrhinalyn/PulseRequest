import { ISLANDS, LEVELS, type IslandId, type LocationId } from './levels';

export { EXIT, ISLANDS, LOCATIONS } from './levels';
export type { IslandId, LocationId } from './levels';

export type PuzzleAction = 'start' | 'left' | 'right' | 'interact' | 'reset';

export interface PuzzleState {
  readonly levelIndex: number;
  readonly phase: 'ready' | 'playing' | 'complete';
  readonly position: LocationId;
  readonly activated: readonly IslandId[];
  readonly message: string;
}

export function initialPuzzle(levelIndex = 0): PuzzleState {
  return {
    levelIndex,
    phase: 'ready',
    position: 'west',
    activated: [],
    message: 'Start ' + LEVELS[levelIndex].title + ' to begin.',
  };
}

export function allCrystalsActive(state: PuzzleState): boolean {
  return ISLANDS.every((island) => state.activated.includes(island.id));
}

export function isComplete(state: PuzzleState): boolean {
  return state.phase === 'complete';
}

/** Adjacent movement and explicit interactions, independent of animation. */
export function transition(
  state: PuzzleState,
  action: PuzzleAction,
): PuzzleState {
  const level = LEVELS[state.levelIndex];
  if (action === 'reset') {
    return initialPuzzle(state.levelIndex);
  }
  if (action === 'start' && state.phase !== 'playing') {
    return {
      ...initialPuzzle(state.levelIndex),
      phase: 'playing',
      message: 'Activate the crystal on each ' + level.place + '.',
    };
  }
  if (state.phase !== 'playing' || action === 'start') {
    return state;
  }

  if (action === 'interact') {
    if (state.position === 'exit') {
      return allCrystalsActive(state)
        ? {
            ...state,
            phase: 'complete',
            message: level.title + ' complete!',
          }
        : { ...state, message: 'Activate all three crystals first.' };
    }
    const current = level.locations.find((item) => item.id === state.position)!;
    if (state.activated.includes(state.position)) {
      return { ...state, message: 'This crystal is already active.' };
    }
    const next: PuzzleState = {
      ...state,
      activated: [...state.activated, state.position],
      message: current.label + ' crystal activated.',
    };
    return allCrystalsActive(next)
      ? {
          ...next,
          message:
            level.setting === 'bridge'
              ? 'All crystals active. The exit bridge is open.'
              : 'All crystals active. The forest gate is open.',
        }
      : next;
  }

  const index = level.locations.findIndex((item) => item.id === state.position);
  const destination = level.locations[index + (action === 'left' ? -1 : 1)];
  if (!destination) {
    return { ...state, message: 'Boundary reached. Choose another direction.' };
  }
  if (destination.id === 'exit' && !allCrystalsActive(state)) {
    return { ...state, message: 'Exit locked. Activate all three crystals.' };
  }
  return {
    ...state,
    position: destination.id,
    message:
      destination.id === 'exit'
        ? 'Exit reached. Enter the portal to complete the level.'
        : 'Moved to the ' +
          destination.label.toLowerCase() +
          (level.place === 'island' ? ' island.' : '.'),
  };
}
