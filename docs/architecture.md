# Architecture

Angular renders the UI; Electron owns the window and lifecycle. TypeScript strict checking is enabled. A sandboxed preload exposes only a read-only session-info IPC method. The main process rejects permission requests, navigation, new windows and webviews, and validates IPC senders.

PQ-01 intentionally contains no game engine, camera SDK, backend, database or authentication. PQ-02 introduces a signal-provider abstraction and synthetic signals; PQ-03 adds rendering; PQ-04/05 introduce puzzle mechanics and the first playable level.

## Synthetic signal engine (PQ-02)

The engine polls a typed, synchronous provider every 250 ms using one monotonic millisecond clock. Samples carry a simulation-only source, quality, timestamp, and two normalized animation channels (rhythm and ambient). These values are not physiological measurements or health targets. The deterministic simulator uses elapsed time, not random values, and owns no timers or devices.

The engine rejects missing, invalid, non-finite, out-of-range, stale (older than 1.5 seconds), future and non-increasing samples. It smooths successive valid samples from the same provider with a fixed 0.25 weight. Missing or invalid primary samples select an independent synthetic fallback; a fresh valid primary sample restores primary mode. Switching sources resets smoothing. If neither provider supplies valid data, the state is unavailable with a null sample; consumers must use neutral static behavior. A provider that fails to start remains unavailable until the next session.

Angular Signals exposes current state to the shell. Start and stop are idempotent; stopping clears the timer, stops both providers and clears the sample. Component destruction stops the engine. The shell offers pause and resume without exposing numerical readings. No camera, microphone, storage, network request, SDK or IPC change is introduced.

## Build and verification

GitHub Actions runs lint, unit tests, production build and an Electron smoke test on Ubuntu. CI installs dependencies using npm ci and the committed package-lock.json, checks formatting without rewriting source, and explicitly installs and verifies Electron before the desktop smoke test. No release packaging or deployment occurs in this milestone.
