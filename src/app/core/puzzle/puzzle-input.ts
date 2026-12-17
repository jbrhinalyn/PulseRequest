import type { PuzzleAction } from './puzzle-state';

export function puzzleActionForKey(key: string): PuzzleAction | null {
  switch (key.toLowerCase()) {
    case 'arrowleft':
    case 'a':
      return 'left';
    case 'arrowright':
    case 'd':
      return 'right';
    case 'e':
      return 'interact';
    default:
      return null;
  }
}
