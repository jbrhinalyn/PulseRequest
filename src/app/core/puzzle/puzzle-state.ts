export const ISLANDS = [
  { id: 'west', label: 'West', x: -2.6, z: 0.8 },
  { id: 'center', label: 'Center', x: 0, z: 0 },
  { id: 'east', label: 'East', x: 2.6, z: -0.8 },
] as const;

export type IslandId = (typeof ISLANDS)[number]['id'];
export type PuzzleAction = 'left' | 'right' | 'interact' | 'reset';

export interface PuzzleState {
  readonly position: IslandId;
  readonly activated: readonly IslandId[];
  readonly message: string;
}

export function initialPuzzle(): PuzzleState {
  return {
    position: 'west',
    activated: [],
    message: 'Activate the crystal on each island.',
  };
}

export function isComplete(state: PuzzleState): boolean {
  return ISLANDS.every((island) => state.activated.includes(island.id));
}

/** Discrete adjacent movement. No timing, graphics or signal dependency. */
export function transition(
  state: PuzzleState,
  action: PuzzleAction,
): PuzzleState {
  if (action === 'reset') {
    return initialPuzzle();
  }
  if (isComplete(state)) {
    return state;
  }

  const index = ISLANDS.findIndex((island) => island.id === state.position);
  const current = ISLANDS[index];
  if (action === 'interact') {
    if (state.activated.includes(current.id)) {
      return { ...state, message: 'This crystal is already active.' };
    }
    const next = {
      ...state,
      activated: [...state.activated, current.id],
      message: current.label + ' crystal activated.',
    };
    return isComplete(next)
      ? { ...next, message: 'Puzzle complete! All three crystals are active.' }
      : next;
  }

  const destination = ISLANDS[index + (action === 'left' ? -1 : 1)];
  if (!destination) {
    return { ...state, message: 'Boundary reached. Choose another direction.' };
  }
  return {
    ...state,
    position: destination.id,
    message: 'Moved to the ' + destination.label.toLowerCase() + ' island.',
  };
}
