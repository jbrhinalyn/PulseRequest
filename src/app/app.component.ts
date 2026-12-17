import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { initialSession } from './core/session';
import { WorldPreviewComponent } from './world-preview.component';
import { idleSignalState, SignalEngine } from './core/signals/signal-engine';

@Component({
  selector: 'pq-root',
  standalone: true,
  imports: [WorldPreviewComponent],
  template: `
    <main class="shell">
      <header>
        <span class="brand">PULSEQUEST</span
        ><span class="mode">Simulation mode</span>
      </header>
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
          <p>Puzzle mechanics preview · Full levels are in development.</p>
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
      <pq-world-preview [state]="signalState()" />
      <footer>Local-first · No camera or account required</footer>
    </main>
  `,
})
export class AppComponent {
  protected readonly session = initialSession();
  protected readonly showDetails = signal(false);
  protected readonly signalState = signal(idleSignalState());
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
}
