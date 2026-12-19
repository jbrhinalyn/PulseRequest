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
  template: `
    <main class="shell">
      <header>
        <span class="brand">PULSEQUEST</span
        ><span class="mode">Simulation mode</span>
        <nav class="shell-nav" aria-label="Application">
          <button type="button" (click)="showHelp()">How to play</button>
          <button
            type="button"
            (click)="toggleSound()"
            [attr.aria-pressed]="soundOn()"
            data-testid="sound-toggle"
          >
            {{ soundOn() ? 'Sound on' : 'Sound off' }}
          </button>
        </nav>
      </header>
      @if (showOnboarding()) {
        <section
          class="onboarding"
          aria-labelledby="onboarding-title"
          tabindex="-1"
          #onboardingCard
          data-testid="onboarding"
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
              the buttons.
            </li>
            <li>
              Activate every crystal, rune or constellation, then enter the
              portal.
            </li>
            <li>
              Synthetic signals animate the world. No camera, microphone or
              account is needed.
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
          <p>Three adventure levels</p>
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
      <pq-world-preview [state]="signalState()" [soundEnabled]="soundOn()" />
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

  protected showHelp(): void {
    this.updatePreferences({ onboarded: false });
    setTimeout(() => this.onboardingCard()?.nativeElement.focus(), 0);
  }

  protected beginAdventure(): void {
    this.updatePreferences({ onboarded: true });
    setTimeout(() => this.worldPreview()?.focusLevelHeading(), 0);
  }

  private updatePreferences(patch: Partial<UiPreferences>): void {
    const next = { ...this.preferences(), ...patch };
    this.preferences.set(next);
    savePreferences(next);
  }
}
