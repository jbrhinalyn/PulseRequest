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
    savePreferences(
      { onboarded: true, sound: false, reduceMotion: true },
      storage,
    );
    expect(loadPreferences(storage)).toEqual({
      onboarded: true,
      sound: false,
      reduceMotion: true,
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
        expect(prefs.reduceMotion).toBe(false);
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
      savePreferences(
        { onboarded: true, sound: true, reduceMotion: false },
        throwing,
      ),
    ).not.toThrow();
  });

  it('persists only whitelisted boolean UI preferences', () => {
    const storage = memoryStorage();
    savePreferences(
      { onboarded: true, sound: false, reduceMotion: true },
      storage,
    );
    const raw = storage.data.get('pulsequest.preferences');
    expect(raw).toBeDefined();
    const parsed = JSON.parse(raw!) as Record<string, unknown>;
    expect(Object.keys(parsed).sort()).toEqual([
      'onboarded',
      'reduceMotion',
      'sound',
    ]);
    for (const value of Object.values(parsed)) {
      expect(typeof value).toBe('boolean');
    }
    expect(storage.data.size).toBe(1);
  });
});
