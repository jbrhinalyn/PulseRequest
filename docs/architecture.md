# Architecture

Angular renders the UI; Electron owns the window and lifecycle. TypeScript strict checking is enabled. A sandboxed preload exposes only a read-only session-info IPC method. The main process rejects permission requests, navigation, new windows and webviews, and validates IPC senders.

PQ-01 intentionally contains no game engine, camera SDK, backend, database or authentication. PQ-02 introduces a signal-provider abstraction and synthetic signals; PQ-03 adds rendering; PQ-04/05 introduce puzzle mechanics and the first playable level. PQ-06 through PQ-08 add the remaining adventure worlds.

## Synthetic signal engine (PQ-02)

The engine polls a typed, synchronous provider every 250 ms using one monotonic millisecond clock. Samples carry a simulation-only source, quality, timestamp, and two normalized animation channels (rhythm and ambient). These values are not physiological measurements or health targets. The deterministic simulator uses elapsed time, not random values, and owns no timers or devices.

The engine rejects missing, invalid, non-finite, out-of-range, stale (older than 1.5 seconds), future and non-increasing samples. It smooths successive valid samples from the same provider with a fixed 0.25 weight. Missing or invalid primary samples select an independent synthetic fallback; a fresh valid primary sample restores primary mode. Switching sources resets smoothing. If neither provider supplies valid data, the state is unavailable with a null sample; consumers must use neutral static behavior. A provider that fails to start remains unavailable until the next session.

Angular Signals exposes current state to the shell. Start and stop are idempotent; stopping clears the timer, stops both providers and clears the sample. Component destruction stops the engine. The shell offers pause and resume without exposing numerical readings. No camera, microphone, storage, network request, SDK or IPC change is introduced.

## World preview (PQ-03)

Three.js renders a small procedural world (three stone islands and crystals) with a virtual perspective camera, hemisphere light and directional light. The renderer uses locally bundled code and no textures, remote assets, physical camera or sensor permissions. Only synthetic PQ-02 animation channels drive small bounded changes to crystal height and light intensity, with frame-time interpolation. No gameplay or scoring is introduced.

The Angular preview owns its renderer, scene, resize observer, media query and visibility listeners, and a single cancellable animation frame loop. Pixel ratio is capped at 1.5; the camera projection follows viewport dimensions. Paused or missing signals, reduced-motion preference, manual static mode and hidden windows stop animation. Static mode renders a neutral scene. If WebGL is unavailable or context is lost, the preview releases graphics and shows a textual static alternative. Destruction cancels frames, disconnects observers, removes listeners and disposes owned geometry, material and renderer resources.

## Puzzle mechanics (PQ-04)

A pure state transition function tracks the current island, unique crystal activations and completion. The three existing island coordinates are shared by the state model and 3D scene. Left/right movement is limited to adjacent islands; outer boundaries prevent movement outside the path. Interaction activates the current crystal only. Repeated activation is idempotent, and completion locks actions until reset. There is no physics engine, timer, sensor input, physiological scoring or persisted progress.

The world preview owns an in-memory Angular signal for puzzle state. Focused keyboard actions (Left/Right or A/D and E) and native buttons call the same transition function; native Tab, Enter and Space behavior is preserved. The text location, objective count, crystal states and action feedback remain available with WebGL disabled, reduced motion or paused synthetic animation. The 3D scene reflects position and activation, including when animation is stopped. PQ-05 extends these mechanics into the first complete level.

## Rhythm Bridge (PQ-05)

The same pure puzzle state now tracks ready, playing and complete phases. Start initializes the west island, adjacent movement and crystal activation remain unchanged, and all three unique activations unlock the final bridge to a fourth location (exit). Explicit interaction at that portal completes the level; replay or reset clears all progress. The renderer uses the shared location coordinates, procedural planks, a portal ring and crystal materials. Bridge emissive intensity follows the existing bounded synthetic animation channel; the final bridge visibility and portal state depend only on crystal activation, not signal values. Neutral motion preserves a static bridge, and text status and native controls remain fully playable without graphics. No new dependencies, storage, timing requirement or device access.

## Living Forest (PQ-06)

Shared level definitions provide titles, locations and environment settings. The pure adventure reducer wraps the existing puzzle reducer and unlocks the next level only after portal completion. Switching to an unlocked level initializes fresh puzzle state; replay/reset never removes unlocks. Unlocks are in memory only. Both levels use adjacent movement, three unique crystal objectives and explicit portal interaction. The forest uses distinct grove locations, a procedural canopy, ground paths and a crystal-gated exit. Existing bounded motion adds subtle foliage movement and lighting; neither availability nor values of synthetic signals affect progression. The preview replaces and disposes the previous scene while retaining its single renderer, resize observer and animation loop. Static mode and text-based controls continue across level changes.

## Forgotten Temple (PQ-07)

An optional ordered sequence in the shared level definition adds rune puzzles without changing the earlier unordered crystal objectives. The temple clue specifies increasing side counts (triangle, square, hexagon), independent of location order. An incorrect interaction clears only the incomplete rune sequence, retaining the current position and all adventure unlocks; a solved sequence remains open until replay or reset. The renderer uses distinct procedural rune shapes, stone columns, a lintel and a gated portal. Existing bounded synthetic motion controls illumination, not puzzle state. The same keyboard and native button actions, accessible clue, objective feedback and text fallback apply. No new dependencies, timing, device permissions or persistence are introduced.

## Celestial Gateway (PQ-08)

The final level uses a separate constellation sequence (2, 3, 5 stars), with visible star counts in the text labels and distinct procedural star clusters. Incorrect alignment clears the incomplete sequence without penalties. The shared reducer locks the exit until all constellations are aligned; entering its portal marks the adventure complete. Replay level and level navigation retain session unlocks and completion history, while Replay adventure starts a fresh in-memory session. The procedural starfield, gateway frame, glowing stars and seal are owned and disposed by the existing scene lifecycle. Existing synthetic illumination remains cosmetic; reduced-motion and WebGL-unavailable modes support the same untimed actions. No new dependencies, storage, timing, physiological scoring or permissions are introduced.

## Professional UI/UX (PQ-09)

A dismissible onboarding card explains the adventure, controls and simulation-only privacy model on first launch and can be reopened with How to play; dismissal and the sound toggle persist as local UI preferences in browser local storage, with graceful in-memory fallback when storage is unavailable. The shell adds a sound toggle and the preview shows world progress (for example, World 2 of 4) and marks the active level with aria-current.

Puzzle transitions map to procedural WebAudio cues through a pure resolver: movement, boundary bumps, activations, portal unlocks, sequence errors, locked exits, level completion, adventure completion and resets. The sound engine creates its AudioContext lazily inside the first user gesture, schedules short oscillator envelopes with no audio assets or network access, and stays silent while disabled or when audio is unavailable. Level headings re-render with a CSS entrance transition and level navigation moves focus to the puzzle controls; all motion is disabled under the system reduced-motion preference.

## Privacy and accessibility (PQ-10)

Privacy posture is verified rather than changed: synthetic samples remain in-memory animation inputs (the engine keeps only the latest sample), storage holds only the whitelisted boolean UI preferences, and device APIs, network access and navigation stay blocked by the sandboxed renderer, CSP and existing permission handlers. The welcome guide is now a labelled dialog that dismisses with Escape and returns focus to its trigger. A persisted Reduce motion preference supplements the system media query and the Static preview toggle: it freezes the animation loop and disables decorative CSS transitions and entrance animations through a shell class. A skip link focuses the puzzle controls, and pressing M toggles sound anywhere without interfering with the A/D/E and arrow gameplay mappings. All confirmations — onboarding, status, progress and completion — remain available as text, so audio is never required.

## Build and verification

GitHub Actions runs lint, unit tests, production build and an Electron smoke test on Ubuntu. CI installs dependencies using npm ci and the committed package-lock.json, checks formatting without rewriting source, and explicitly installs and verifies Electron before the desktop smoke test. No release packaging or deployment occurs in this milestone.
