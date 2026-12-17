# Architecture

Angular renders the UI; Electron owns the window and lifecycle. TypeScript strict checking is enabled. A sandboxed preload exposes only a read-only session-info IPC method. The main process rejects permission requests, navigation, new windows and webviews, and validates IPC senders.

PQ-01 intentionally contains no game engine, camera SDK, backend, database or authentication. PQ-02 adds a signal-provider abstraction and synthetic signals; PQ-03 adds rendering; PQ-04/05 introduce puzzle mechanics and the first playable level.

## Build and verification

GitHub Actions runs lint, unit tests, production build and an Electron smoke test on Ubuntu. CI installs dependencies using npm ci and the committed package-lock.json, checks formatting without rewriting source, and explicitly installs and verifies Electron before the desktop smoke test. No release packaging or deployment occurs in this milestone.
