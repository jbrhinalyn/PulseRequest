import { describe, expect, it } from 'vitest';
import { puzzleActionForKey } from '../../src/app/core/puzzle/puzzle-input';

describe('puzzle keyboard input', () => {
  it('maps arrow keys and letter alternatives to the same movement', () => {
    expect(puzzleActionForKey('ArrowLeft')).toBe('left');
    expect(puzzleActionForKey('a')).toBe('left');
    expect(puzzleActionForKey('A')).toBe('left');
    expect(puzzleActionForKey('ArrowRight')).toBe('right');
    expect(puzzleActionForKey('d')).toBe('right');
    expect(puzzleActionForKey('D')).toBe('right');
  });

  it('maps interaction but leaves native button and navigation keys alone', () => {
    expect(puzzleActionForKey('e')).toBe('interact');
    expect(puzzleActionForKey('E')).toBe('interact');
    for (const key of ['Tab', 'Enter', ' ', 'Escape', 'ArrowUp']) {
      expect(puzzleActionForKey(key)).toBeNull();
    }
  });
});
