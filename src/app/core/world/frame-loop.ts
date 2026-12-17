export interface FrameScheduler {
  request(callback: (time: number) => void): number;
  cancel(id: number): void;
}

export class FrameLoop {
  private running = false;
  private pending: number | null = null;
  private previous: number | null = null;

  constructor(
    private readonly scheduler: FrameScheduler,
    private readonly draw: (deltaMs: number) => void,
    private readonly onError: () => void,
  ) {}

  start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.pending = this.scheduler.request(this.frame);
  }

  stop(): void {
    this.running = false;
    if (this.pending !== null) {
      this.scheduler.cancel(this.pending);
    }
    this.pending = null;
    this.previous = null;
  }

  private readonly frame = (now: number): void => {
    this.pending = null;
    if (!this.running) {
      return;
    }

    const delta =
      this.previous === null
        ? 0
        : Math.min(100, Math.max(0, now - this.previous));
    this.previous = now;
    try {
      this.draw(delta);
    } catch {
      this.stop();
      this.onError();
    }
    if (this.running) {
      this.pending = this.scheduler.request(this.frame);
    }
  };
}
