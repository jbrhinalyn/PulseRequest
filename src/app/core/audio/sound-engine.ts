import { SOUND_CUES, type SoundCue } from './sound-cues';

type ContextFactory = () => AudioContext | null;

function browserContext(): AudioContext | null {
  try {
    const scope = globalThis as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctor = scope.AudioContext ?? scope.webkitAudioContext;
    return Ctor ? new Ctor() : null;
  } catch {
    return null;
  }
}

const ATTACK_SECONDS = 0.015;
const RELEASE_PADDING_SECONDS = 0.05;

/**
 * Procedural WebAudio feedback. The context is created lazily on the first
 * cue so it always starts inside a user gesture; playback is silenced when
 * disabled or when no audio device is available.
 */
export class SoundEngine {
  private context: AudioContext | null = null;
  private contextFailed = false;

  constructor(
    private readonly factory: ContextFactory = browserContext,
    private readonly enabled: () => boolean = () => true,
  ) {}

  cue(cue: SoundCue): void {
    if (!this.enabled()) {
      return;
    }
    const context = this.context ?? this.open();
    if (!context) {
      return;
    }
    if (context.state === 'suspended') {
      void context.resume().catch(() => undefined);
    }
    const start = context.currentTime;
    for (const spec of SOUND_CUES[cue]) {
      const at = start + (spec.delay ?? 0);
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = spec.type;
      oscillator.frequency.setValueAtTime(spec.frequency, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(
        Math.max(spec.gain, 0.0002),
        at + ATTACK_SECONDS,
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, at + spec.duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + spec.duration + RELEASE_PADDING_SECONDS);
    }
  }

  dispose(): void {
    const context = this.context;
    this.context = null;
    if (context && context.state !== 'closed') {
      void context.close().catch(() => undefined);
    }
  }

  private open(): AudioContext | null {
    if (this.contextFailed) {
      return null;
    }
    try {
      this.context = this.factory();
      if (!this.context) {
        this.contextFailed = true;
      }
    } catch {
      this.contextFailed = true;
    }
    return this.context;
  }
}
