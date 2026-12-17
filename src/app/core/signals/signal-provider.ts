/** Synthetic animation data, not measurements of a person. */
export interface SignalSample {
  readonly source: 'simulation';
  readonly quality: 'valid' | 'invalid' | 'pending';
  readonly timestamp: number;
  readonly rhythm: number | null;
  readonly ambient: number | null;
}

export interface ValidSignal extends SignalSample {
  readonly quality: 'valid';
  readonly rhythm: number;
  readonly ambient: number;
}

/** Providers use the engine's monotonic millisecond clock. */
export interface SignalProvider {
  start(now: number): void;
  read(now: number): SignalSample | null;
  stop(): void;
}

export const SAMPLE_INTERVAL_MS = 250;
export const MAX_SAMPLE_AGE_MS = 1500;

function isChannel(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}

export function isValidSignal(
  value: unknown,
  now: number,
  previousTimestamp = -1,
): value is ValidSignal {
  if (typeof value !== 'object' || value === null || !Number.isFinite(now)) {
    return false;
  }

  const sample = value as Partial<SignalSample>;
  return (
    sample.source === 'simulation' &&
    sample.quality === 'valid' &&
    typeof sample.timestamp === 'number' &&
    Number.isFinite(sample.timestamp) &&
    sample.timestamp >= 0 &&
    sample.timestamp <= now &&
    now - sample.timestamp <= MAX_SAMPLE_AGE_MS &&
    sample.timestamp > previousTimestamp &&
    isChannel(sample.rhythm) &&
    isChannel(sample.ambient)
  );
}

export function smoothSignal(
  previous: ValidSignal,
  current: ValidSignal,
): ValidSignal {
  const weight = 0.25;
  return {
    ...current,
    rhythm: previous.rhythm + (current.rhythm - previous.rhythm) * weight,
    ambient: previous.ambient + (current.ambient - previous.ambient) * weight,
  };
}
