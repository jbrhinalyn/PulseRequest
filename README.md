# PulseQuest — The Living World

A local-first, accessible desktop puzzle adventure. Independent portfolio project.

## Development

Requires Node.js 22.12+ (22.x recommended) and npm.

```sh
npm install
npm run build
npm start
```

For renderer-only development: `npm run dev`.

Run `npm run lint`, `npm test` and `npm run test:e2e` after building. On headless Linux use `xvfb-run -a npm run test:e2e`. Use `npm run format` to format source files.

The initial foundation uses synthetic mode only; it does not acquire camera data. The game engine and signal simulator are subsequent milestones. No backend or credentials are required.

See [architecture](docs/architecture.md), [privacy](PRIVACY.md) and [roadmap #1](https://github.com/jbrhinalyn/PulseRequest/issues/1).
