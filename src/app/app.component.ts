import { Component, signal } from '@angular/core';
import { initialSession } from './core/session';

@Component({
  selector: 'pq-root',
  standalone: true,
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
          <p>Foundation preview · Gameplay is not yet available.</p>
          <p>Mode: {{ session.mode }} · Camera disabled</p>
        </div>
      </section>
      <footer>Local-first · No camera or account required</footer>
    </main>
  `,
})
export class AppComponent {
  protected readonly session = initialSession();
  protected readonly showDetails = signal(false);
}
