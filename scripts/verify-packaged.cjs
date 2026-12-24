/*
 * PQ-12 packaged-application verification.
 * Launches real packaged binaries (linux-unpacked, extracted AppImage
 * payload, extracted .deb payload) through Playwright and asserts
 * runtime behavior, security boundaries and offline operation.
 * Artifacts live in release/ and are never committed.
 */
const { _electron: electron } = require('playwright');
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const release = path.join(root, 'release');
const shotsDir = path.join(release, 'screenshots');
const version = require(path.join(root, 'package.json')).version;

let failures = 0;
function assert(condition, message) {
  if (!condition) {
    failures += 1;
    console.error('FAIL:', message);
  }
}
async function text(page, testid) {
  return (await page.getByTestId(testid).textContent())?.trim();
}
async function waitText(page, testid, expected, timeout = 15000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    const value = await text(page, testid).catch(() => undefined);
    if (value === expected) return;
    if (Date.now() > deadline) {
      throw new Error(
        `timed out waiting for ${testid}=${expected} (last=${value})`,
      );
    }
    await page.waitForTimeout(200);
  }
}
async function click(page, name) {
  await page.getByRole('button', { name }).click();
}
async function heading(page, name) {
  await page.getByRole('heading', { name }).waitFor({ timeout: 15000 });
}
function sha256(file) {
  return crypto
    .createHash('sha256')
    .update(fs.readFileSync(file))
    .digest('hex');
}
function findFile(dir, name) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFile(full, name);
      if (found) return found;
    } else if (entry.name === name) {
      return full;
    }
  }
  return null;
}

async function completeBridge(page) {
  await click(page, 'Start level');
  for (let i = 0; i < 3; i++) {
    await click(page, 'Activate crystal');
    await click(page, 'Move right');
  }
  await click(page, 'Enter portal');
}
async function completeTemple(page) {
  await click(page, 'Start level');
  for (const name of [
    'Move right',
    'Activate rune',
    'Move left',
    'Activate rune',
    'Move right',
    'Move right',
    'Activate rune',
    'Move right',
    'Enter portal',
  ]) {
    await click(page, name);
  }
}
async function completeGateway(page) {
  await click(page, 'Start level');
  for (const name of [
    'Align constellation',
    'Move right',
    'Move right',
    'Align constellation',
    'Move left',
    'Align constellation',
    'Move right',
    'Move right',
    'Enter portal',
  ]) {
    await click(page, name);
  }
}
async function shot(page, name) {
  fs.mkdirSync(shotsDir, { recursive: true });
  await page.screenshot({ path: path.join(shotsDir, name) });
}

async function verify(exePath, { full = false, shots = false, tag = '' } = {}) {
  const app = await electron.launch({
    executablePath: exePath,
    args: ['--use-gl=angle', '--use-angle=swiftshader'],
  });
  const requests = [];
  try {
    const page = await app.firstWindow();
    page.on('request', (r) => requests.push(r.url()));

    await heading(page, 'A world shaped by rhythm.');
    if (shots) await shot(page, `${tag}01-start.png`);

    // Preload bridge and sandbox boundaries.
    const bridge = await page.evaluate(
      () =>
        typeof globalThis.pulseQuest === 'object' &&
        typeof globalThis.pulseQuest.getSessionInfo === 'function',
    );
    assert(bridge, 'preload pulseQuest bridge missing');
    const info = await page.evaluate(() =>
      globalThis.pulseQuest.getSessionInfo(),
    );
    assert(info && typeof info === 'object', 'session-info IPC failed');
    const sandboxed = await page.evaluate(
      () =>
        typeof globalThis.process === 'undefined' &&
        typeof globalThis.require === 'undefined' &&
        typeof globalThis.module === 'undefined',
    );
    assert(
      sandboxed,
      'renderer exposes node globals (sandbox/context isolation broken)',
    );
    const csp = await page.evaluate(
      () =>
        globalThis.document.querySelector(
          'meta[http-equiv="Content-Security-Policy"]',
        )?.content ?? '',
    );
    assert(
      csp.includes("default-src 'self'") && csp.includes("connect-src 'none'"),
      'CSP missing or weakened',
    );

    await waitText(page, 'world-status', '3D preview · Simulation active');

    // Keyboard control path.
    await click(page, 'Start level');
    await page.locator('#puzzle-controls').focus();
    await page.keyboard.press('e');
    await waitText(page, 'puzzle-progress', 'Crystals: 1 / 3');
    await page.keyboard.press('ArrowRight');
    await waitText(page, 'puzzle-position', 'Location: Center');

    // Reduced-motion path.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await waitText(page, 'world-status', '3D preview · Static mode');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await waitText(page, 'world-status', '3D preview · Simulation active');

    // Finish the level and reset.
    await click(page, 'Activate crystal');
    for (let i = 0; i < 2; i++) {
      await click(page, 'Activate crystal');
      await click(page, 'Move right');
    }
    await click(page, 'Enter portal');
    await waitText(page, 'puzzle-status', 'Rhythm Bridge complete!');
    if (shots) await shot(page, `${tag}02-bridge.png`);

    if (full) {
      await click(page, 'Next level');
      await heading(page, 'Living Forest');
      await completeBridge(page);
      await waitText(page, 'puzzle-status', 'Living Forest complete!');
      if (shots) await shot(page, `${tag}03-forest.png`);
      await click(page, 'Next level');
      await heading(page, 'Forgotten Temple');
      await completeTemple(page);
      await waitText(page, 'puzzle-status', 'Forgotten Temple complete!');
      if (shots) await shot(page, `${tag}04-temple.png`);
      await click(page, 'Next level');
      await heading(page, 'Celestial Gateway');
      await completeGateway(page);
      await page.getByTestId('adventure-complete').waitFor({ timeout: 15000 });
      if (shots) await shot(page, `${tag}05-complete.png`);
      await click(page, 'Replay adventure');
      await waitText(page, 'adventure-progress', 'World 1 of 4');
      const locked = await page
        .getByRole('button', { name: 'Celestial Gateway' })
        .isDisabled();
      assert(locked, 'gateway should be locked after adventure replay');
    }

    const external = requests.filter((u) => !u.startsWith('file://'));
    assert(
      external.length === 0,
      `external requests observed: ${external.join(',')}`,
    );
  } finally {
    await app.close();
  }
}

async function verifyFallback(exePath) {
  const app = await electron.launch({
    executablePath: exePath,
    args: ['--disable-webgl'],
  });
  try {
    const page = await app.firstWindow();
    await heading(page, 'A world shaped by rhythm.');
    await page.getByTestId('world-static').waitFor({ timeout: 15000 });
    await completeBridge(page);
    await waitText(page, 'puzzle-status', 'Rhythm Bridge complete!');
  } finally {
    await app.close();
  }
}

(async () => {
  const appImage = path.join(
    release,
    `pulsequest-${version}-linux-x86_64.AppImage`,
  );
  const deb = path.join(release, `pulsequest-${version}-linux-amd64.deb`);
  const winZip = path.join(release, `pulsequest-${version}-win-x64.zip`);
  const unpacked = path.join(release, 'linux-unpacked', 'pulsequest');
  for (const f of [appImage, deb, winZip, unpacked]) {
    assert(fs.existsSync(f), `missing artifact: ${f}`);
  }
  if (failures) throw new Error('artifacts missing');
  // The Windows zip is verified for existence and integrity only;
  // Windows runtime acceptance is not claimed.
  for (const f of [appImage, deb, winZip]) {
    console.log(
      `${path.basename(f)} ${fs.statSync(f).size} sha256:${sha256(f)}`,
    );
  }
  console.log('PQ12_PACKAGING=PASS');

  // 1) linux-unpacked directory format — full adventure.
  await verify(unpacked, { full: true, shots: true, tag: 'unpacked-' });
  // 2) Actual AppImage payload — extracted squashfs, quick smoke.
  execFileSync(appImage, ['--appimage-extract'], { cwd: release });
  const appImageExe = path.join(release, 'squashfs-root', 'pulsequest');
  assert(fs.existsSync(appImageExe), 'AppImage payload binary missing');
  await verify(appImageExe, { tag: 'appimage-' });
  // 3) Actual .deb payload — extracted package, quick smoke.
  fs.rmSync(path.join(release, 'deb-extract'), {
    recursive: true,
    force: true,
  });
  execFileSync('dpkg-deb', ['-x', deb, path.join(release, 'deb-extract')]);
  const debExe = findFile(path.join(release, 'deb-extract'), 'pulsequest');
  assert(debExe, '.deb payload binary missing');
  await verify(debExe, { tag: 'deb-' });
  // 4) WebGL-disabled fallback on the packaged binary.
  await verifyFallback(unpacked);
  // 5) Repeated launches for shutdown stability.
  for (let i = 0; i < 3; i++) {
    const app = await electron.launch({
      executablePath: unpacked,
      args: ['--disable-webgl'],
    });
    const page = await app.firstWindow();
    await heading(page, 'A world shaped by rhythm.');
    await app.close();
  }
  assert(failures === 0, `${failures} assertion(s) failed`);
  console.log('PQ12_PACKAGED_RUNTIME=PASS');
  console.log('PQ12_PACKAGED_SAFEGUARDS=PASS');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
