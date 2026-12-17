import {
  isValidSignal,
  SAMPLE_INTERVAL_MS,
  smoothSignal,
  type SignalProvider,
  type ValidSignal,
} from './signal-provider';
import { SimulatedSignalProvider } from './simulated-signal-provider';

export type SignalState =
  | { readonly mode: 'idle' | 'unavailable'; readonly sample: null }
  | { readonly mode: 'primary' | 'fallback'; readonly sample: ValidSignal };

export function idleSignalState(): SignalState {
  return { mode: 'idle', sample: null };
}

interface ProviderSlot {
  readonly provider: SignalProvider;
  ready: boolean;
  lastTimestamp: number;
}

function slot(provider: SignalProvider): ProviderSlot {
  return { provider, ready: false, lastTimestamp: -1 };
}

export class SignalEngine {
  private readonly primary: ProviderSlot;
  private readonly fallback: ProviderSlot;
  private timer: ReturnType<typeof setInterval> | null = null;
  private state: SignalState = idleSignalState();

  constructor(
    private readonly onState: (state: SignalState) => void,
    primary: SignalProvider = new SimulatedSignalProvider(),
    fallback: SignalProvider = new SimulatedSignalProvider(Math.PI / 2),
    private readonly clock: () => number = () => performance.now(),
  ) {
    this.primary = slot(primary);
    this.fallback = slot(fallback);
  }

  start(): void {
    if (this.timer !== null) {
      return;
    }

    const now = this.clock();
    this.startProvider(this.primary, now);
    this.startProvider(this.fallback, now);
    this.timer = setInterval(() => this.tick(), SAMPLE_INTERVAL_MS);
    this.tick();
  }

  stop(): void {
    if (this.timer === null) {
      return;
    }

    clearInterval(this.timer);
    this.timer = null;
    this.stopProvider(this.primary);
    this.stopProvider(this.fallback);
    this.publish(idleSignalState());
  }

  private startProvider(entry: ProviderSlot, now: number): void {
    entry.lastTimestamp = -1;
    try {
      entry.provider.start(now);
      entry.ready = true;
    } catch {
      entry.ready = false;
    }
  }

  private stopProvider(entry: ProviderSlot): void {
    entry.ready = false;
    entry.lastTimestamp = -1;
    try {
      entry.provider.stop();
    } catch {
      // A failed provider must not prevent cleanup of the other provider.
    }
  }

  private read(entry: ProviderSlot, now: number): ValidSignal | null {
    if (!entry.ready) {
      return null;
    }

    try {
      const sample = entry.provider.read(now);
      if (isValidSignal(sample, now, entry.lastTimestamp)) {
        entry.lastTimestamp = sample.timestamp;
        // Copy at the boundary so subsequent provider mutation is isolated.
        return {
          source: 'simulation',
          quality: 'valid',
          timestamp: sample.timestamp,
          rhythm: sample.rhythm,
          ambient: sample.ambient,
        };
      }
    } catch {
      // Treat provider exceptions as signal loss, not application failures.
    }

    return null;
  }

  private tick(): void {
    const now = this.clock();
    const primary = this.read(this.primary, now);
    const fallback = primary ? null : this.read(this.fallback, now);
    const sample = primary ?? fallback;
    if (sample === null) {
      this.publish({ mode: 'unavailable', sample: null });
      return;
    }

    const mode = primary ? 'primary' : 'fallback';
    const previous = this.state;
    this.publish({
      mode,
      sample:
        previous.mode === mode && previous.sample !== null
          ? smoothSignal(previous.sample, sample)
          : sample,
    });
  }

  private publish(state: SignalState): void {
    this.state = state;
    this.onState(state);
  }
}
