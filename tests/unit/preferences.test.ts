import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type PreferenceStorage,
} from '../../src/app/core/ui/preferences';

function memoryStorage(): PreferenceStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('UI preferences', () => {
  it('returns defaults when storage is empty or unavailable', () => {
    expect(loadPreferences(memoryStorage())).toEqual(DEFAULT_PREFERENCES);
    expect(loadPreferences(null)).toEqual(DEFAULT_PREFERENCES);
  });

  it('round-trips saved preferences', () => {
    const storage = memoryStorage();
    savePreferences({ onboarded: true, sound: false }, storage);
    expect(loadPreferences(storage)).toEqual({
      onboarded: true,
      sound: false,
    });
  });

  it('ignores corrupt or mistyped stored values', () => {
    for (const raw of [
      'not json',
      'null',
      '"text"',
      '42',
      '{"onboarded":"yes","sound":"off"}',
      '{"sound":false}',
    ]) {
      const storage = memoryStorage();
      storage.setItem('pulsequest.preferences', raw);
      const prefs = loadPreferences(storage);
      expect(prefs.onboarded).toBe(false);
      if (raw === '{"sound":false}') {
        expect(prefs.sound).toBe(false);
      } else {
        expect(prefs).toEqual(DEFAULT_PREFERENCES);
      }
    }
  });

  it('survives storage failures without throwing', () => {
    const throwing: PreferenceStorage = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    expect(loadPreferences(throwing)).toEqual(DEFAULT_PREFERENCES);
    expect(() =>
      savePreferences({ onboarded: true, sound: true }, throwing),
    ).not.toThrow();
  });
});
