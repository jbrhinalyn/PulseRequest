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
import { SoundEngine } from './core/audio/sound-engine';
import { cueForTransition } from './core/audio/sound-cues';
import { puzzleActionForKey } from './core/puzzle/puzzle-input';
import {
  allCrystalsActive,
  type PuzzleAction,
  type PuzzleState,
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
      <div class="world-layout">
        <aside class="world-sidebar">
          <nav class="puzzle-actions level-nav" aria-label="Adventure levels">
            @for (item of levels; track item.id; let i = $index) {
              <button
                type="button"
                [disabled]="i > adventure().unlocked"
                [class.is-complete]="worldComplete(i)"
                [class.is-locked]="i > adventure().unlocked"
                [attr.aria-pressed]="puzzle().levelIndex === i"
                [attr.aria-current]="puzzle().levelIndex === i ? 'step' : null"
                (click)="chooseLevel(i)"
              >
                {{ item.title }}
              </button>
            }
          </nav>
          <p class="adventure-progress" data-testid="adventure-progress">
            World {{ puzzle().levelIndex + 1 }} of {{ levels.length }}
          </p>
          <ol class="adventure-track" aria-label="Adventure progress">
            @for (item of levels; track item.id; let i = $index) {
              <li
                [class.is-complete]="worldComplete(i)"
                [class.is-current]="puzzle().levelIndex === i"
                [class.is-locked]="i > adventure().unlocked"
                [attr.aria-current]="puzzle().levelIndex === i ? 'step' : null"
                [attr.aria-label]="
                  item.title +
                  ' — ' +
                  (worldComplete(i)
                    ? 'completed'
                    : puzzle().levelIndex === i
                      ? 'current'
                      : i > adventure().unlocked
                        ? 'locked'
                        : 'unlocked')
                "
              >
                {{ i + 1 }}
              </li>
            }
          </ol>
          @for (lvl of [level()]; track lvl.id) {
            <div class="level-heading">
              <p class="eyebrow">LEVEL {{ lvl.number }}</p>
              <h2 id="world-preview-title" #levelHeading tabindex="-1">
                {{ lvl.title }}
              </h2>
              <p>{{ lvl.description }}</p>
            </div>
          }
        </aside>
        <div class="world-stage">
          <div class="world-viewport" #viewport>
            <canvas #canvas aria-hidden="true" [hidden]="!available()"></canvas>
            @if (!available()) {
              <div class="world-static" data-testid="world-static">
                <p>{{ level().fallback }}</p>
                <p>Static preview · No graphics acceleration required.</p>
              </div>
            }
          </div>
          <div class="stage-bar">
            <p role="status" data-testid="world-status">{{ status() }}</p>
            <button
              type="button"
              (click)="toggleStatic()"
              [attr.aria-pressed]="staticRequested()"
            >
              Static preview
            </button>
          </div>
          <p class="world-note">
            Synthetic signals animate the scene only. Puzzle actions have no
            time limit.
          </p>
        </div>
      </div>
      <section
        id="puzzle-controls"
        class="puzzle-controls"
        aria-labelledby="puzzle-title"
        aria-describedby="puzzle-help"
        tabindex="0"
        #puzzleControls
        (keydown)="onPuzzleKey($event)"
      >
        <div class="puzzle-main">
          <h3 id="puzzle-title">{{ puzzleTitle() }}</h3>
          @if (level().clue) {
            <p
              class="clue-card"
              [attr.data-testid]="
                level().setting === 'gateway'
                  ? 'constellation-clue'
                  : 'rune-clue'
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
            <button
              type="button"
              class="hud-primary"
              (click)="act('start'); puzzleControls.focus()"
            >
              {{
                puzzle().phase === 'complete' ? 'Replay level' : 'Start level'
              }}
            </button>
          }
          @if (puzzle().phase === 'complete' && canContinue()) {
            <button
              type="button"
              class="hud-next"
              (click)="nextLevel(); puzzleControls.focus()"
            >
              Next level
            </button>
          }
          @if (
            adventure().completed &&
            puzzle().phase === 'complete' &&
            !canContinue()
          ) {
            <div
              class="completion-card"
              role="status"
              data-testid="adventure-complete"
            >
              <h4>Adventure complete!</h4>
              <p>
                You restored all four worlds and opened the Celestial Gateway.
              </p>
            </div>
            <button
              type="button"
              class="hud-primary"
              (click)="replayAdventure(); puzzleControls.focus()"
            >
              Replay adventure
            </button>
          }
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
              class="hud-primary"
              (click)="act('interact')"
              [disabled]="puzzle().phase !== 'playing'"
            >
              {{ interactionLabel() }}
            </button>
            <button type="button" class="hud-quiet" (click)="act('reset')">
              Reset puzzle
            </button>
          </div>
        </div>
        <div class="puzzle-details">
          <p data-testid="level-phase">Level: {{ puzzle().phase }}</p>
          <p class="stat-location" data-testid="puzzle-position">
            Location: {{ location() }}
          </p>
          <p data-testid="puzzle-progress">{{ progressText() }}</p>
          <div
            class="progress-meter"
            role="progressbar"
            aria-label="Puzzle progress"
            aria-valuemin="0"
            [attr.aria-valuemax]="islands().length"
            [attr.aria-valuenow]="puzzle().activated.length"
            [attr.aria-valuetext]="progressText()"
          >
            <div class="progress-fill" [style.width.%]="progressPct()"></div>
          </div>
          <p
            class="portal-status"
            [class.is-open]="portalOpen()"
            data-testid="portal-status"
          >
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
          <p role="status" data-testid="puzzle-status">
            {{ puzzle().message }}
          </p>
        </div>
      </section>
    </section>
  `,
})
export class WorldPreviewComponent implements AfterViewInit {
  readonly state = input.required<SignalState>();
  readonly soundEnabled = input(true);
  readonly reduceMotion = input(false);
  private readonly audio = new SoundEngine(undefined, () =>
    this.soundEnabled(),
  );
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
  protected readonly progressPct = computed(() => {
    const total = this.islands().length;
    if (total === 0) {
      return 0;
    }
    return Math.round((this.puzzle().activated.length / total) * 100);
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
  protected worldComplete(index: number): boolean {
    return index < this.adventure().unlocked || this.adventure().completed;
  }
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
  private readonly reducedEffective = computed(
    () => this.systemReduced() || this.reduceMotion() || this.staticRequested(),
  );
  private readonly levelHeading =
    viewChild<ElementRef<HTMLHeadingElement>>('levelHeading');
  private readonly puzzleSection =
    viewChild<ElementRef<HTMLElement>>('puzzleControls');
  private renderer: WebGLRenderer | null = null;
  private world: WorldScene | null = null;
  private appliedPuzzle: PuzzleState | null = null;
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
      const reduced = this.reducedEffective();
      if (this.available()) {
        if (this.world?.level !== level) {
          try {
            this.world?.dispose();
            this.world = new WorldScene(level);
            this.motion = NEUTRAL_MOTION;
            this.appliedPuzzle = null;
            this.onResize();
          } catch {
            this.fail();
          }
        }
        if (this.available()) {
          if (this.appliedPuzzle !== puzzle) {
            this.world?.applyPuzzle(puzzle);
            this.appliedPuzzle = puzzle;
          }
          this.update(state, reduced);
        }
      }
    });
  }

  protected act(action: PuzzleAction): void {
    const before = this.adventure();
    this.adventure.update((state) => play(state, action));
    const after = this.adventure();
    const cue =
      after.completed && !before.completed
        ? 'adventure'
        : cueForTransition(before.puzzle, after.puzzle, action);
    if (cue !== null) {
      this.audio.cue(cue);
    }
  }

  protected chooseLevel(index: number): void {
    this.adventure.update((state) => selectLevel(state, index));
    this.audio.cue('ui');
    this.focusPuzzle();
  }

  protected replayAdventure(): void {
    this.adventure.set(initialAdventure());
    this.audio.cue('reset');
    this.focusPuzzle();
  }

  protected toggleStatic(): void {
    this.staticRequested.update((value) => !value);
    this.audio.cue('ui');
  }

  focusLevelHeading(): void {
    this.levelHeading()?.nativeElement.focus();
  }

  focusPuzzleControls(): void {
    this.focusPuzzle();
  }

  private focusPuzzle(): void {
    this.puzzleSection()?.nativeElement.focus();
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
      this.update(this.state(), this.reducedEffective());
    } catch {
      this.fail();
    }
  }

  private readonly onMedia = (event: MediaQueryListEvent): void => {
    this.systemReduced.set(event.matches);
  };

  private readonly onVisibility = (): void => {
    if (this.available()) {
      this.update(this.state(), this.reducedEffective());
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
    const reduced = this.reducedEffective();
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
    this.audio.dispose();
    this.releaseGraphics();
  }
}
