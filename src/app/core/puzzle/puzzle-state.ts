export const ISLANDS = [
  { id: 'west', label: 'West', x: -2.6, z: 0.8 },
  { id: 'center', label: 'Center', x: 0, z: 0 },
  { id: 'east', label: 'East', x: 2.6, z: -0.8 },
] as const;

export const EXIT = { id: 'exit', label: 'Exit', x: 5.2, z: -1.6 } as const;
export const LOCATIONS = [...ISLANDS, EXIT] as const;

export type IslandId = (typeof ISLANDS)[number]['id'];
export type LocationId = (typeof LOCATIONS)[number]['id'];
export type PuzzleAction = 'start' | 'left' | 'right' | 'interact' | 'reset';

export interface PuzzleState {
  readonly phase: 'ready' | 'playing' | 'complete';
  readonly position: LocationId;
  readonly activated: readonly IslandId[];
  readonly message: string;
}

export function initialPuzzle(): PuzzleState {
  return {
    phase: 'ready',
    position: 'west',
    activated: [],
    message: 'Start Rhythm Bridge to begin.',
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
  if (action === 'reset') {
    return initialPuzzle();
  }
  if (action === 'start' && state.phase !== 'playing') {
    return {
      ...initialPuzzle(),
      phase: 'playing',
      message: 'Activate the crystal on each island.',
    };
  }
  if (state.phase !== 'playing' || action === 'start') {
    return state;
  }

  if (action === 'interact') {
    if (state.position === 'exit') {
      return allCrystalsActive(state)
        ? { ...state, phase: 'complete', message: 'Rhythm Bridge complete!' }
        : { ...state, message: 'Activate all three crystals first.' };
    }
    const current = ISLANDS.find((island) => island.id === state.position)!;
    if (state.activated.includes(current.id)) {
      return { ...state, message: 'This crystal is already active.' };
    }
    const next = {
      ...state,
      activated: [...state.activated, current.id],
      message: current.label + ' crystal activated.',
    };
    return allCrystalsActive(next)
      ? { ...next, message: 'All crystals active. The exit bridge is open.' }
      : next;
  }

  const index = LOCATIONS.findIndex((item) => item.id === state.position);
  const destination = LOCATIONS[index + (action === 'left' ? -1 : 1)];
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
        : 'Moved to the ' + destination.label.toLowerCase() + ' island.',
  };
}
