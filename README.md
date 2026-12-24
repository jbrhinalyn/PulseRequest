# PulseQuest — The Living World

A local-first, accessible desktop puzzle adventure. Independent portfolio project.

## Development

Requires Node.js 22.12+ (22.x recommended) and npm.

```sh
npm ci
npm run build
npm start
```

For renderer-only development: `npm run dev`.

Run `npm run lint`, `npm test` and `npm run test:e2e` after building. On headless Linux use `xvfb-run -a npm run test:e2e`. Use `npm run format` to format source files.

The application uses synthetic mode only; it does not acquire camera data. Open Project status to inspect, pause or resume the synthetic signal stream. The living world preview uses Three.js with a virtual camera and locally generated geometry. Use Static preview to disable animation; the system reduced-motion preference is also respected. A text alternative remains available when WebGL cannot initialize. Level 01, Rhythm Bridge, is playable: select Start level, move between islands using Left/Right or A/D, and activate each crystal with E or the equivalent buttons. Once all three crystals are active, cross the final bridge and enter the exit portal using E or Enter portal. Replay level starts a fresh session. Gameplay is untimed and independent of synthetic animation and WebGL availability. Complete Rhythm Bridge to unlock Level 02, Living Forest. Explore Fern, Willow and Moon groves, activate their crystals and enter the forest exit. Complete Living Forest to unlock Level 03, Forgotten Temple. Read the clue, activate triangle, square and hexagon runes in order, and enter the temple portal. An incorrect rune clears the current sequence without a penalty or time limit. Complete Forgotten Temple to unlock Level 04, Celestial Gateway. Align the constellations from fewest to most stars (2, 3, 5), then enter the gateway to finish the adventure. Replay level retains unlocks; Replay adventure starts fresh from Rhythm Bridge. Use the level buttons to revisit unlocked levels; switching starts the selected level fresh. Unlocks remain in memory for this session only. No backend or credentials are required. A welcome guide appears on first launch and can be reopened with How to play; it explains the controls and the simulation-only privacy model, and dismisses with Begin adventure or Escape. Procedural sound effects are generated with WebAudio, can be toggled with the Sound control or the M key, and respect the system reduced-motion preference for all transitions. A Reduce motion control freezes all decorative animation and persists as a local preference; a skip link jumps straight to the puzzle controls for keyboard users.

See [architecture](docs/architecture.md), [privacy](PRIVACY.md) and [roadmap #1](https://github.com/jbrhinalyn/PulseRequest/issues/1).
