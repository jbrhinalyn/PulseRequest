# PulseQuest — The Living World

A local-first, accessible desktop puzzle adventure. Independent portfolio project.

Guide a pulse of light through four procedural worlds — Rhythm Bridge, Living Forest, Forgotten Temple and Celestial Gateway. Each world asks for three activations in the right places, ends at a portal and unlocks the next. The temple and gateway add ordered sequences (runes by side count, constellations by star count) with an on-screen clue; mistakes reset only the current sequence, never progress. Gameplay is untimed and driven entirely by keyboard or native buttons; a synthetic signal engine animates the scenery but never affects progression.

## Technology stack

Angular 21 (zoneless signals), Three.js, Electron 45, TypeScript strict. No backend, database, accounts or network use at runtime.

## Supported desktop platforms

| Platform    | Artifact       | Status                                                      |
| ----------- | -------------- | ----------------------------------------------------------- |
| Linux x64   | AppImage       | Built and runtime-verified locally                          |
| Linux x64   | .deb package   | Built and runtime-verified locally (extracted payload)      |
| Windows x64 | Portable zip   | Built; runtime not verified on Windows                      |
| Windows x64 | NSIS installer | Requires Wine or a Windows build host; not produced locally |
| macOS       | —              | Deferred; no macOS build environment                        |

## Prerequisites

Node.js 22.12+ (22.x recommended) and npm.

## Local development

```sh
npm ci
npm run build
npm start            # launches the packaged-style Electron app from source
npm run dev          # renderer-only dev server on 127.0.0.1
```

Checks: `npm run format`, `npm run lint`, `npm test` (unit), and — after building — `npm run test:e2e` (Electron desktop tests; on headless Linux use `xvfb-run -a npm run test:e2e`).

## Production build and packaging

```sh
npm run build              # Angular production bundle in dist/pulsequest
npm run pack               # unpacked app directory in release/linux-unpacked
npm run package:linux      # AppImage + .deb into release/
npm run package:win        # Windows portable zip into release/
npm run package:win:nsis   # optional NSIS installer; requires Wine or a Windows host
npm run verify:packaged    # launches packaged binaries and asserts runtime safeguards
```

Artifacts are written to the git-ignored `release/` directory and are not committed or published. Installers are unsigned: operating systems may show a standard unknown-publisher or security prompt — use your normal judgment for unsigned applications; do not disable OS security features.

### Install and launch (Linux)

- AppImage: `chmod +x pulsequest-*-x86_64.AppImage && ./pulsequest-*-x86_64.AppImage`
- Debian/Ubuntu: `sudo dpkg -i pulsequest-*-amd64.deb`, then launch `pulsequest` from the menu or PATH. Uninstall with `sudo apt remove pulsequest`.
- Windows: unzip `pulsequest-*-win-x64.zip` and run `pulsequest.exe` (unverified on Windows).

## Controls and accessibility

- Move: `Left`/`Right` arrows or `A`/`D`. Interact: `E` or the on-screen buttons. `M` toggles sound anywhere.
- Reduce motion: shell toggle, persisted; the system `prefers-reduced-motion` setting and the Static preview toggle are also honored.
- All status, progress and completion is available as text; audio cues are optional. A text-only fallback appears when WebGL is unavailable.

## Privacy

Simulation-only. No camera, microphone, network, telemetry or account. Only three UI preferences persist in local storage. See [PRIVACY.md](PRIVACY.md).

## Troubleshooting

- Blank preview or "3D rendering unavailable": WebGL could not initialize (GPU/driver). The app remains fully playable in the text fallback.
- Linux sandbox error on some kernels (uncommon): install the .deb, which sets up the chrome-sandbox helper correctly, or check your distribution's Electron guidance.
- Wayland compositors: the app runs under XWayland; use `--ozone-platform=wayland` if your environment supports it.

## Current limitations

Unsigned artifacts; default Electron icon (no approved icon assets exist); Windows builds are unverified on a real Windows environment; no macOS build; performance figures in [architecture.md](docs/architecture.md) are single-machine measurements, not certification.

See [architecture](docs/architecture.md), [privacy](PRIVACY.md), [demo guide](docs/demo.md) and [roadmap #1](https://github.com/jbrhinalyn/PulseRequest/issues/1).
