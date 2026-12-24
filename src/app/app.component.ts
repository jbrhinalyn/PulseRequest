import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { initialSession } from './core/session';
import { WorldPreviewComponent } from './world-preview.component';
import { idleSignalState, SignalEngine } from './core/signals/signal-engine';
import {
  loadPreferences,
  savePreferences,
  type UiPreferences,
} from './core/ui/preferences';

@Component({
  selector: 'pq-root',
  standalone: true,
  imports: [WorldPreviewComponent],
  host: { '(window:keydown)': 'onGlobalKey($event)' },
  template: `
    <main class="shell" [class.reduce-motion]="reduceMotion()">
      <a
        class="skip-link"
        href="#puzzle-controls"
        (click)="skipToPuzzle($event)"
        >Skip to puzzle controls</a
      >
      <header>
        <span class="brand">PULSEQUEST</span
        ><span class="mode">Simulation mode</span>
        <nav class="shell-nav" aria-label="Application">
          <button type="button" (click)="showHelp()" #helpButton>
            How to play
          </button>
          <button
            type="button"
            (click)="toggleSound()"
            [attr.aria-pressed]="soundOn()"
            data-testid="sound-toggle"
          >
            {{ soundOn() ? 'Sound on' : 'Sound off' }}
          </button>
          <button
            type="button"
            (click)="toggleReducedMotion()"
            [attr.aria-pressed]="reduceMotion()"
            data-testid="motion-toggle"
          >
            Reduce motion
          </button>
        </nav>
      </header>
      @if (showOnboarding()) {
        <section
          class="onboarding"
          role="dialog"
          aria-labelledby="onboarding-title"
          tabindex="-1"
          #onboardingCard
          data-testid="onboarding"
          (keydown.escape)="dismissOnboarding()"
        >
          <p class="eyebrow">WELCOME</p>
          <h2 id="onboarding-title">A puzzle adventure in four worlds</h2>
          <p>
            Restore the Rhythm Bridge, Living Forest, Forgotten Temple and
            Celestial Gateway at your own pace — no timers, no scores.
          </p>
          <ul class="onboarding-points">
            <li>
              Move with Left/Right arrows or A/D and interact with E — or use
              the buttons. Press M to toggle sound.
            </li>
            <li>
              Activate every crystal, rune or constellation, then enter the
              portal.
            </li>
            <li>
              Synthetic signals animate the world. No camera, microphone or
              account is needed, and nothing leaves this device.
            </li>
            <li>
              Only your guide, sound and reduce-motion preferences are stored on
              this device.
            </li>
          </ul>
          <button
            type="button"
            (click)="beginAdventure()"
            data-testid="begin-adventure"
          >
            Begin adventure
          </button>
        </section>
      }
      <section class="hero" aria-labelledby="welcome">
        <p class="eyebrow">THE LIVING WORLD</p>
        <h1 id="welcome">A world shaped by rhythm.</h1>
        <p>Explore a puzzle adventure built around accessible interaction.</p>
        <button
          type="button"
          (click)="showDetails.set(!showDetails())"
          [attr.aria-expanded]="showDetails()"
          aria-controls="details"
        >
          Project status
        </button>
        <div id="details" [hidden]="!showDetails()">
          <p>Four adventure worlds</p>
          <p>Mode: {{ session.mode }} · Camera disabled</p>
          <p data-testid="signal-status" role="status">
            {{ simulationStatus() }}
          </p>
          <button type="button" (click)="toggleSimulation()">
            {{
              signalState().mode === 'idle'
                ? 'Resume simulation'
                : 'Pause simulation'
            }}
          </button>
        </div>
      </section>
      <pq-world-preview
        [state]="signalState()"
        [soundEnabled]="soundOn()"
        [reduceMotion]="reduceMotion()"
      />
      <footer>Local-first · No camera or account required</footer>
    </main>
  `,
})
export class AppComponent {
  protected readonly session = initialSession();
  protected readonly showDetails = signal(false);
  protected readonly signalState = signal(idleSignalState());
  protected readonly preferences = signal<UiPreferences>(loadPreferences());
  protected readonly showOnboarding = computed(
    () => !this.preferences().onboarded,
  );
  protected readonly soundOn = computed(() => this.preferences().sound);
  protected readonly reduceMotion = computed(
    () => this.preferences().reduceMotion,
  );
  protected readonly simulationStatus = computed(() => {
    switch (this.signalState().mode) {
      case 'idle':
        return 'Synthetic stream paused';
      case 'primary':
        return 'Synthetic stream active';
      case 'fallback':
        return 'Backup synthetic stream active';
      case 'unavailable':
        return 'Synthetic stream unavailable';
    }
  });
  private readonly engine = new SignalEngine((state) =>
    this.signalState.set(state),
  );
  private readonly worldPreview = viewChild(WorldPreviewComponent);
  private readonly onboardingCard =
    viewChild<ElementRef<HTMLElement>>('onboardingCard');
  private readonly helpButton =
    viewChild<ElementRef<HTMLElement>>('helpButton');

  constructor() {
    inject(DestroyRef).onDestroy(() => this.engine.stop());
    this.engine.start();
  }

  protected toggleSimulation(): void {
    if (this.signalState().mode === 'idle') {
      this.engine.start();
    } else {
      this.engine.stop();
    }
  }

  protected toggleSound(): void {
    this.updatePreferences({ sound: !this.preferences().sound });
  }

  protected toggleReducedMotion(): void {
    this.updatePreferences({ reduceMotion: !this.preferences().reduceMotion });
  }

  protected onGlobalKey(event: KeyboardEvent): void {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.isComposing ||
      event.defaultPrevented ||
      event.repeat
    ) {
      return;
    }
    if (event.key.toLowerCase() === 'm') {
      this.toggleSound();
    }
  }

  protected skipToPuzzle(event: Event): void {
    event.preventDefault();
    this.worldPreview()?.focusPuzzleControls();
  }

  protected showHelp(): void {
    this.updatePreferences({ onboarded: false });
    setTimeout(() => this.onboardingCard()?.nativeElement.focus(), 0);
  }

  protected beginAdventure(): void {
    this.updatePreferences({ onboarded: true });
    setTimeout(() => this.worldPreview()?.focusLevelHeading(), 0);
  }

  protected dismissOnboarding(): void {
    this.updatePreferences({ onboarded: true });
    setTimeout(() => this.helpButton()?.nativeElement.focus(), 0);
  }

  private updatePreferences(patch: Partial<UiPreferences>): void {
    const next = { ...this.preferences(), ...patch };
    this.preferences.set(next);
    savePreferences(next);
  }
}
