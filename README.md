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

The application uses synthetic mode only; it does not acquire camera data. Open Project status to inspect, pause or resume the synthetic signal stream. The living world preview uses Three.js with a virtual camera and locally generated geometry. Use Static preview to disable animation; the system reduced-motion preference is also respected. A text alternative remains available when WebGL cannot initialize. The crystal puzzle preview supports adjacent movement and activation through focused keyboard controls (Left/Right or A/D and E) or equivalent buttons. Activate all three crystals, then reset to replay. Gameplay is independent of synthetic animation and WebGL availability; the first complete level is a subsequent milestone. No backend or credentials are required.

See [architecture](docs/architecture.md), [privacy](PRIVACY.md) and [roadmap #1](https://github.com/jbrhinalyn/PulseRequest/issues/1).
