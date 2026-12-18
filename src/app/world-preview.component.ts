import {
  AfterViewInit,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { WebGLRenderer } from 'three';
import type { SignalState } from './core/signals/signal-engine';
import { puzzleActionForKey } from './core/puzzle/puzzle-input';
import {
  allCrystalsActive,
  type PuzzleAction,
} from './core/puzzle/puzzle-state';
import {
  initialAdventure,
  play,
  selectLevel,
} from './core/puzzle/adventure-state';
import { LEVELS } from './core/puzzle/levels';
import { FrameLoop } from './core/world/frame-loop';
import {
  advanceMotion,
  NEUTRAL_MOTION,
  targetMotion,
} from './core/world/world-motion';
import { WorldScene } from './core/world/world-scene';

@Component({
  selector: 'pq-world-preview',
  standalone: true,
  template: `
    <section class="world-preview" aria-labelledby="world-preview-title">
      <nav class="puzzle-actions" aria-label="Adventure levels">
        @for (item of levels; track item.id; let i = $index) {
          <button
            type="button"
            [disabled]="i > adventure().unlocked"
            [attr.aria-pressed]="puzzle().levelIndex === i"
            (click)="chooseLevel(i)"
          >
            {{ item.title }}
          </button>
        }
      </nav>
      <p class="eyebrow">LEVEL {{ level().number }}</p>
      <h2 id="world-preview-title">{{ level().title }}</h2>
      <p>{{ level().description }}</p>
      <div class="world-viewport" #viewport>
        <canvas #canvas aria-hidden="true" [hidden]="!available()"></canvas>
        @if (!available()) {
          <div class="world-static" data-testid="world-static">
            <p>{{ level().fallback }}</p>
            <p>Static preview · No graphics acceleration required.</p>
          </div>
        }
      </div>
      <p role="status" data-testid="world-status">{{ status() }}</p>
      <button
        type="button"
        (click)="staticRequested.set(!staticRequested())"
        [attr.aria-pressed]="staticRequested()"
      >
        Static preview
      </button>
      <p class="world-note">
        Synthetic signals animate the scene only. Puzzle actions have no time
        limit.
      </p>
      <section
        class="puzzle-controls"
        aria-labelledby="puzzle-title"
        aria-describedby="puzzle-help"
        tabindex="0"
        #puzzleControls
        (keydown)="onPuzzleKey($event)"
      >
        <h3 id="puzzle-title">{{ puzzleTitle() }}</h3>
        @if (level().clue) {
          <p
            [attr.data-testid]="
              level().setting === 'gateway' ? 'constellation-clue' : 'rune-clue'
            "
          >
            {{ level().clue }}
          </p>
        }
        <p id="puzzle-help">
          Focus this area and use Left/Right arrows or A/D to move, and E to
          interact. The buttons perform the same actions.
        </p>
        @if (puzzle().phase !== 'playing') {
          <button type="button" (click)="act('start'); puzzleControls.focus()">
            {{ puzzle().phase === 'complete' ? 'Replay level' : 'Start level' }}
          </button>
        }
        @if (puzzle().phase === 'complete' && canContinue()) {
          <button type="button" (click)="nextLevel(); puzzleControls.focus()">
            Next level
          </button>
        }
        @if (
          adventure().completed &&
          puzzle().phase === 'complete' &&
          !canContinue()
        ) {
          <div role="status" data-testid="adventure-complete">
            <h4>Adventure complete!</h4>
            <p>
              You restored all four worlds and opened the Celestial Gateway.
            </p>
          </div>
          <button
            type="button"
            (click)="replayAdventure(); puzzleControls.focus()"
          >
            Replay adventure
          </button>
        }
        <p data-testid="level-phase">Level: {{ puzzle().phase }}</p>
        <p data-testid="puzzle-position">Location: {{ location() }}</p>
        <p data-testid="puzzle-progress">{{ progressText() }}</p>
        <p data-testid="portal-status">
          Exit portal:
          {{ portalOpen() ? 'Open' : 'Locked' }}
        </p>
        <ul class="puzzle-islands">
          @for (island of islands(); track island.id) {
            <li>
              {{ island.label }}: {{ island.active ? 'Active' : 'Inactive' }}
              @if (puzzle().position === island.id) {
                (Current location)
              }
            </li>
          }
        </ul>
        <p role="status" data-testid="puzzle-status">{{ puzzle().message }}</p>
        <div class="puzzle-actions">
          <button
            type="button"
            (click)="act('left')"
            [disabled]="puzzle().phase !== 'playing'"
          >
            Move left
          </button>
          <button
            type="button"
            (click)="act('right')"
            [disabled]="puzzle().phase !== 'playing'"
          >
            Move right
          </button>
          <button
            type="button"
            (click)="act('interact')"
            [disabled]="puzzle().phase !== 'playing'"
          >
            {{ interactionLabel() }}
          </button>
          <button type="button" (click)="act('reset')">Reset puzzle</button>
        </div>
      </section>
    </section>
  `,
})
export class WorldPreviewComponent implements AfterViewInit {
  readonly state = input.required<SignalState>();
  private readonly canvas =
    viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly viewport =
    viewChild.required<ElementRef<HTMLDivElement>>('viewport');
  protected readonly levels = LEVELS;
  protected readonly adventure = signal(initialAdventure());
  protected readonly puzzle = computed(() => this.adventure().puzzle);
  protected readonly level = computed(() => LEVELS[this.puzzle().levelIndex]);
  protected readonly puzzleTitle = computed(() =>
    this.level().setting === 'gateway'
      ? 'Constellation puzzle'
      : this.level().sequence
        ? 'Rune puzzle'
        : 'Crystal puzzle',
  );
  protected readonly progressText = computed(() => {
    const label =
      this.level().setting === 'gateway'
        ? 'Constellations'
        : this.level().sequence
          ? 'Runes'
          : 'Crystals';
    const count = this.puzzle().activated.length;
    return label + ': ' + count + ' / ' + this.islands().length;
  });
  protected readonly interactionLabel = computed(() => {
    if (this.puzzle().position === 'exit') {
      return 'Enter portal';
    }
    return this.level().setting === 'gateway'
      ? 'Align constellation'
      : this.level().sequence
        ? 'Activate rune'
        : 'Activate crystal';
  });
  protected readonly islands = computed(() =>
    this.level()
      .locations.filter((item) => item.id !== 'exit')
      .map((item) => ({
        ...item,
        active: this.puzzle().activated.some((id) => id === item.id),
      })),
  );
  protected readonly canContinue = computed(
    () => this.puzzle().levelIndex + 1 <= this.adventure().unlocked,
  );
  protected readonly portalOpen = computed(() =>
    allCrystalsActive(this.puzzle()),
  );
  protected readonly location = computed(() => {
    const id = this.puzzle().position;
    return this.level().locations.find((item) => item.id === id)?.label;
  });
  protected readonly available = signal(false);
  protected readonly staticRequested = signal(false);
  protected readonly status = signal('Static preview');
  private readonly systemReduced = signal(false);
  private renderer: WebGLRenderer | null = null;
  private world: WorldScene | null = null;
  private motion = NEUTRAL_MOTION;
  private readonly loop = new FrameLoop(
    {
      request: (callback) => requestAnimationFrame(callback),
      cancel: (id) => cancelAnimationFrame(id),
    },
    (delta) => this.draw(delta),
    () => this.fail(),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cleanup());
    effect(() => {
      const state = this.state();
      const level = this.level();
      const puzzle = this.puzzle();
      const reduced = this.systemReduced() || this.staticRequested();
      if (this.available()) {
        if (this.world?.level !== level) {
          try {
            this.world?.dispose();
            this.world = new WorldScene(level);
            this.motion = NEUTRAL_MOTION;
            this.onResize();
          } catch {
            this.fail();
          }
        }
        if (this.available()) {
          this.world?.applyPuzzle(puzzle);
          this.update(state, reduced);
        }
      }
    });
  }

  protected act(action: PuzzleAction): void {
    this.adventure.update((state) => play(state, action));
  }

  protected chooseLevel(index: number): void {
    this.adventure.update((state) => selectLevel(state, index));
  }

  protected replayAdventure(): void {
    this.adventure.set(initialAdventure());
  }

  protected nextLevel(): void {
    this.chooseLevel(this.puzzle().levelIndex + 1);
  }

  protected onPuzzleKey(event: KeyboardEvent): void {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.isComposing ||
      event.defaultPrevented
    ) {
      return;
    }
    const action = puzzleActionForKey(event.key);
    if (action) {
      event.preventDefault();
      if (!event.repeat) {
        this.act(action);
      }
    }
  }

  private media: MediaQueryList | null = null;
  private observer: ResizeObserver | null = null;
  private canvasElement: HTMLCanvasElement | null = null;

  ngAfterViewInit(): void {
    const canvas = this.canvas().nativeElement;
    this.canvasElement = canvas;
    this.media = matchMedia('(prefers-reduced-motion: reduce)');
    this.systemReduced.set(this.media.matches);
    this.media.addEventListener('change', this.onMedia);
    document.addEventListener('visibilitychange', this.onVisibility);
    canvas.addEventListener('webglcontextlost', this.onContextLost);

    try {
      this.world = new WorldScene(this.level());
      this.renderer = new WebGLRenderer({ canvas, antialias: true });
      this.available.set(true);
      this.observer = new ResizeObserver(this.onResize);
      this.observer.observe(this.viewport().nativeElement);
      this.onResize();
      this.update(this.state(), this.systemReduced() || this.staticRequested());
    } catch {
      this.fail();
    }
  }

  private readonly onMedia = (event: MediaQueryListEvent): void => {
    this.systemReduced.set(event.matches);
  };

  private readonly onVisibility = (): void => {
    if (this.available()) {
      this.update(this.state(), this.systemReduced() || this.staticRequested());
    }
  };

  private readonly onContextLost = (event: Event): void => {
    event.preventDefault();
    this.fail();
  };

  private readonly onResize = (): void => {
    if (!this.renderer || !this.world) {
      return;
    }
    try {
      const { clientWidth, clientHeight } = this.viewport().nativeElement;
      if (clientWidth === 0 || clientHeight === 0) {
        return;
      }
      this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
      this.renderer.setSize(clientWidth, clientHeight, false);
      this.world.resize(clientWidth, clientHeight);
      if (!document.hidden) {
        this.render();
      }
    } catch {
      this.fail();
    }
  };

  private update(state: SignalState, reduced: boolean): void {
    if (reduced || state.sample === null || document.hidden) {
      this.loop.stop();
      this.motion = NEUTRAL_MOTION;
      this.status.set(
        reduced ? '3D preview · Static mode' : '3D preview · Paused',
      );
      if (!document.hidden) {
        try {
          this.render();
        } catch {
          this.fail();
        }
      }
    } else {
      this.status.set('3D preview · Simulation active');
      this.loop.start();
    }
  }

  private draw(delta: number): void {
    const reduced = this.systemReduced() || this.staticRequested();
    if (reduced || document.hidden || this.state().sample === null) {
      this.update(this.state(), reduced);
      return;
    }
    this.motion = advanceMotion(
      this.motion,
      targetMotion(this.state(), false),
      delta,
    );
    this.render();
  }

  private render(): void {
    if (this.world && this.renderer) {
      this.world.applyPuzzle(this.puzzle());
      this.world.apply(this.motion);
      this.renderer.render(this.world.scene, this.world.camera);
    }
  }

  private fail(): void {
    this.available.set(false);
    this.status.set('Static preview · 3D rendering unavailable');
    this.releaseGraphics();
  }

  private releaseGraphics(): void {
    this.loop.stop();
    this.observer?.disconnect();
    this.observer = null;
    this.world?.dispose();
    this.world = null;
    const renderer = this.renderer;
    this.renderer = null;
    if (renderer) {
      renderer.dispose();
      renderer.forceContextLoss();
    }
  }

  private cleanup(): void {
    this.media?.removeEventListener('change', this.onMedia);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvasElement?.removeEventListener(
      'webglcontextlost',
      this.onContextLost,
    );
    this.releaseGraphics();
  }
}
