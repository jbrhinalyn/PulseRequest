/** Local UI preferences; stored on-device only, never transmitted. */
export interface UiPreferences {
  readonly onboarded: boolean;
  readonly sound: boolean;
  readonly reduceMotion: boolean;
}

export const DEFAULT_PREFERENCES: UiPreferences = Object.freeze({
  onboarded: false,
  sound: true,
  reduceMotion: false,
});

const STORAGE_KEY = 'pulsequest.preferences';

export interface PreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): PreferenceStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadPreferences(
  storage: PreferenceStorage | null = defaultStorage(),
): UiPreferences {
  if (!storage) {
    return DEFAULT_PREFERENCES;
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) {
      return DEFAULT_PREFERENCES;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_PREFERENCES;
    }
    const record = parsed as Record<string, unknown>;
    return {
      onboarded: record['onboarded'] === true,
      sound:
        typeof record['sound'] === 'boolean'
          ? record['sound']
          : DEFAULT_PREFERENCES.sound,
      reduceMotion:
        typeof record['reduceMotion'] === 'boolean'
          ? record['reduceMotion']
          : DEFAULT_PREFERENCES.reduceMotion,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(
  preferences: UiPreferences,
  storage: PreferenceStorage | null = defaultStorage(),
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // Storage may be unavailable; preferences remain in memory only.
  }
}
