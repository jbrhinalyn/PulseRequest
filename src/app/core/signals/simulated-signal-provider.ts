import type { SignalProvider, ValidSignal } from './signal-provider';

/** Deterministic, time-based animation channels; owns no timers or devices. */
export class SimulatedSignalProvider implements SignalProvider {
  private startedAt: number | null = null;

  constructor(private readonly phase = 0) {}

  start(now: number): void {
    this.startedAt ??= now;
  }

  read(now: number): ValidSignal | null {
    if (this.startedAt === null || now < this.startedAt) {
      return null;
    }

    const elapsed = (now - this.startedAt) / 1000;
    return {
      source: 'simulation',
      quality: 'valid',
      timestamp: now,
      rhythm: (1 + Math.sin(elapsed * Math.PI * 2 + this.phase)) / 2,
      ambient: (1 + Math.sin((elapsed * Math.PI) / 3 + this.phase)) / 2,
    };
  }

  stop(): void {
    this.startedAt = null;
  }
}
