# Architecture

Angular renders the UI; Electron owns the window and lifecycle. TypeScript strict checking is enabled. A sandboxed preload exposes only a read-only session-info IPC method. The main process rejects permission requests, navigation, new windows and webviews, and validates IPC senders.

PQ-01 intentionally contains no game engine, camera SDK, backend, database or authentication. PQ-02 adds a signal-provider abstraction and synthetic signals; PQ-03 adds rendering; PQ-04/05 introduce puzzle mechanics and the first playable level.

## Build and verification

GitHub Actions runs lint, unit tests, production build and an Electron smoke test on Ubuntu. Dependency installation initially uses npm install with exact direct dependency versions; a verified package-lock.json is required before switching CI to npm ci and claiming reproducible builds. No release packaging or deployment occurs in this milestone.
