# Portfolio demonstration guide

A short walkthrough of PulseQuest — The Living World using the packaged or development build. Everything below uses the built-in synthetic signal simulation; no camera, sensors, accounts or network are involved. Sample screenshots captured during packaged verification live in the local `release/screenshots/` directory and are not published.

## 1. Startup and onboarding

Launch the app (`npm start` or the installed binary). On first launch the welcome guide appears: it explains the four-world adventure, the controls and the simulation-only privacy model. Dismiss it with **Begin adventure** or `Escape`; it can be reopened with **How to play**. Note that all controls are reachable by keyboard and the dialog returns focus when closed.

## 2. Rhythm Bridge

Select **Start level**. Move between the three islands with `Left`/`Right` (or `A`/`D`) and press `E` (or **Activate crystal**) on each island. Status text narrates position and progress (for example "Crystals: 2 / 3"). When all three crystals glow, the final bridge appears; move to it and press `E` at the portal to complete the level.

## 3. Living Forest

**Next level** unlocks and focuses the forest. Same crystal loop in a grove setting — Fern, Willow and Moon groves — ending at the forest exit portal.

## 4. Forgotten Temple

An ordered rune sequence replaces the unordered crystals: read the clue, then activate the triangle, square and hexagon runes in increasing side-count order. A wrong rune clears only the current sequence — no penalty, no timer. Solve it and enter the temple portal.

## 5. Celestial Gateway

The finale uses constellations instead of runes: align them from fewest to most stars (2, 3, 5), then enter the gateway.

## 6. Completion and replay

The completion banner confirms the adventure finished. **Replay adventure** resets to Rhythm Bridge; **Replay level** retries the current world while keeping session unlocks; unlocked world buttons let you jump back and forth.

## 7. Accessibility and reduced motion

Use the skip link to jump straight to the puzzle controls. Toggle **Reduce motion** to freeze the animation loop and decorative transitions (persisted); the OS `prefers-reduced-motion` setting is honored automatically. Toggle **Sound** or press `M` anywhere — every audio cue has a text equivalent, so nothing is lost. Toggle **Static preview** for a completely still scene.

## 8. Camera-free synthetic signal demonstration

Open **Project status** to inspect the synthetic signal engine. It emits simulated rhythm and ambient values on a fixed interval that gently animate crystal light and lift. Pause and resume the simulation to show that rendering follows the stream while gameplay never depends on it. No device is ever accessed — the provider is a deterministic in-app simulator.

## 9. Static fallback demonstration

Launch with WebGL unavailable (for example `--disable-webgl`, or on a system without GPU support): the preview reports "3D rendering unavailable" and swaps to a text scene summary. Every world remains fully playable to completion.
