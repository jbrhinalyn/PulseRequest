import { test, expect, _electron as electron } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const electronExecutable = createRequire(resolve('package.json'))(
  'electron',
) as string;

test('desktop shell exposes safe session info and keyboard-accessible status', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['.'],
  });
  try {
    const page = await app.firstWindow();
    await expect(
      page.getByRole('heading', { name: 'A world shaped by rhythm.' }),
    ).toBeVisible();
    const button = page.getByRole('button', { name: 'Project status' });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByText('Mode: simulation · Camera disabled'),
    ).toBeVisible();
    const status = page.getByTestId('signal-status');
    await expect(status).toHaveText('Synthetic stream active');
    await page.getByRole('button', { name: 'Pause simulation' }).click();
    await expect(status).toHaveText('Synthetic stream paused');
    await page.getByRole('button', { name: 'Resume simulation' }).click();
    await expect(status).toHaveText('Synthetic stream active');
    const info = await page.evaluate(async () => {
      const api = (
        window as unknown as {
          pulseQuest: { getSessionInfo(): Promise<unknown> };
        }
      ).pulseQuest;
      return api.getSessionInfo();
    });
    expect(info).toEqual({ mode: 'simulation', cameraEnabled: false });
    expect(
      await page.evaluate(
        () => typeof (window as unknown as { require?: unknown }).require,
      ),
    ).toBe('undefined');
    const preferences = await app.evaluate(({ BrowserWindow }) => {
      const window = BrowserWindow.getAllWindows()[0];
      const prefs = window.webContents.getLastWebPreferences();
      return {
        contextIsolation: prefs.contextIsolation,
        sandbox: prefs.sandbox,
        nodeIntegration: prefs.nodeIntegration,
        webSecurity: prefs.webSecurity,
      };
    });
    expect(preferences).toEqual({
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    });
  } finally {
    await app.close();
  }
});

test('world preview respects static and reduced-motion modes', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['.'],
  });
  try {
    const page = await app.firstWindow();
    await expect(
      page.getByRole('heading', { name: 'Rhythm Bridge' }),
    ).toBeVisible();
    const status = page.getByTestId('world-status');
    await expect(status).toHaveText(
      /3D preview · Simulation active|Static preview · 3D rendering unavailable/,
    );
    const graphics = (await status.textContent())?.startsWith('3D preview');
    const toggle = page.getByRole('button', { name: 'Static preview' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    if (graphics) {
      await expect(status).toHaveText('3D preview · Static mode');
      await expect(page.locator('.world-viewport canvas')).toBeVisible();
    } else {
      await expect(page.getByTestId('world-static')).toBeVisible();
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    if (graphics) {
      await expect(status).toHaveText('3D preview · Static mode');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await expect(status).toHaveText('3D preview · Simulation active');
    } else {
      await expect(page.getByTestId('world-static')).toBeVisible();
    }
  } finally {
    await app.close();
  }
});

test('renders the 3D scene with an explicit software graphics driver', async () => {
  // Test-only driver for trusted local assets on GPU-less CI runners.
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '.'],
  });
  try {
    const page = await app.firstWindow();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const status = page.getByTestId('world-status');
    await expect(status).toHaveText('3D preview · Simulation active');
    const canvas = page.locator('.world-viewport canvas');
    await expect(canvas).toBeVisible();
    expect(
      await canvas.evaluate((element: HTMLCanvasElement) => {
        const gl = element.getContext('webgl2');
        return (
          gl !== null &&
          !gl.isContextLost() &&
          gl.drawingBufferWidth > 0 &&
          gl.drawingBufferHeight > 0
        );
      }),
    ).toBe(true);

    const toggle = page.getByRole('button', { name: 'Static preview' });
    await toggle.click();
    await expect(status).toHaveText('3D preview · Static mode');
    const still = await canvas.screenshot();
    await toggle.click();
    await expect(status).toHaveText('3D preview · Simulation active');
    await expect
      .poll(async () => !(await canvas.screenshot()).equals(still))
      .toBe(true);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(status).toHaveText('3D preview · Static mode');
    await expect(canvas).toBeVisible();
    console.log('PQ03_WEBGL_RENDERING=PASS (software driver)');
    await page.getByRole('button', { name: 'Start level' }).click();
    const beforeMove = await canvas.screenshot();
    await page.getByRole('button', { name: 'Move right' }).click();
    await expect(page.getByTestId('puzzle-position')).toHaveText(
      'Location: Center',
    );
    await expect
      .poll(async () => !(await canvas.screenshot()).equals(beforeMove))
      .toBe(true);
    console.log('PQ04_STATIC_3D_INTERACTION=PASS');
  } finally {
    await app.close();
  }
});

test('completes and resets the puzzle without WebGL or timed input', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--disable-webgl', '.'],
  });
  try {
    const page = await app.firstWindow();
    await expect(page.getByTestId('world-static')).toBeVisible();
    const area = page.getByRole('region', { name: 'Crystal puzzle' });
    const position = page.getByTestId('puzzle-position');
    const progress = page.getByTestId('puzzle-progress');
    const status = page.getByTestId('puzzle-status');
    await page.getByRole('button', { name: 'Start level' }).click();
    await area.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(status).toContainText('Boundary reached');
    await page.keyboard.press('e');
    await expect(progress).toHaveText('Crystals: 1 / 3');
    await page.keyboard.press('e');
    await expect(progress).toHaveText('Crystals: 1 / 3');
    await page.keyboard.press('ArrowRight');
    await expect(position).toHaveText('Location: Center');
    await page.getByRole('button', { name: 'Activate crystal' }).click();
    await page.getByRole('button', { name: 'Move right' }).click();
    await expect(position).toHaveText('Location: East');
    await page.getByRole('button', { name: 'Move right' }).click();
    await expect(status).toContainText('Exit locked');
    await page.getByRole('button', { name: 'Project status' }).click();
    await page.getByRole('button', { name: 'Pause simulation' }).click();
    await page.getByRole('button', { name: 'Activate crystal' }).click();
    await expect(progress).toHaveText('Crystals: 3 / 3');
    await expect(status).toContainText('exit bridge is open');
    await page.getByRole('button', { name: 'Move right' }).click();
    await expect(position).toHaveText('Location: Exit');
    await page.getByRole('button', { name: 'Enter portal' }).click();
    await expect(status).toHaveText('Rhythm Bridge complete!');
    await page.getByRole('button', { name: 'Reset puzzle' }).click();
    await expect(position).toHaveText('Location: West');
    await expect(progress).toHaveText('Crystals: 0 / 3');
    console.log('PQ04_ACCESSIBLE_PUZZLE=PASS');
  } finally {
    await app.close();
  }
});

test('plays Rhythm Bridge through the portal and replays in static 3D', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '.'],
  });
  try {
    const page = await app.firstWindow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.getByTestId('world-status')).toHaveText(
      '3D preview · Static mode',
    );
    const phase = page.getByTestId('level-phase');
    const position = page.getByTestId('puzzle-position');
    const progress = page.getByTestId('puzzle-progress');
    const portal = page.getByTestId('portal-status');
    const canvas = page.locator('.world-viewport canvas');
    await expect(phase).toHaveText('Level: ready');
    await expect(portal).toHaveText('Exit portal: Locked');
    await page.getByRole('button', { name: 'Start level' }).click();
    await expect(phase).toHaveText('Level: playing');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowRight');
    await expect(portal).toHaveText('Exit portal: Locked');
    const locked = await canvas.screenshot();
    await page.keyboard.press('e');
    await expect(portal).toHaveText('Exit portal: Open');
    await expect
      .poll(async () => !(await canvas.screenshot()).equals(locked))
      .toBe(true);
    await page.keyboard.press('ArrowRight');
    await expect(position).toHaveText('Location: Exit');
    await expect(phase).toHaveText('Level: playing');
    await page.keyboard.press('e');
    await expect(phase).toHaveText('Level: complete');
    await page.getByRole('button', { name: 'Replay level' }).click();
    await expect(phase).toHaveText('Level: playing');
    await expect(portal).toHaveText('Exit portal: Locked');
    await expect(position).toHaveText('Location: West');
    await expect(progress).toHaveText('Crystals: 0 / 3');
    console.log('PQ05_RHYTHM_BRIDGE=PASS');
  } finally {
    await app.close();
  }
});

test('unlocks Living Forest and preserves replay in graphics fallback', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--disable-webgl', '.'],
  });
  try {
    const page = await app.firstWindow();
    await expect(page.getByTestId('world-static')).toBeVisible();
    const forest = page.getByRole('button', { name: 'Living Forest' });
    const right = page.getByRole('button', { name: 'Move right' });
    const activate = page.getByRole('button', { name: 'Activate crystal' });
    const phase = page.getByTestId('level-phase');
    const position = page.getByTestId('puzzle-position');
    const portal = page.getByTestId('portal-status');
    await expect(forest).toBeDisabled();
    await page.getByRole('button', { name: 'Start level' }).click();
    for (let i = 0; i < 3; i++) {
      await activate.click();
      await right.click();
    }
    await expect(forest).toBeDisabled();
    await page.getByRole('button', { name: 'Enter portal' }).click();
    await expect(forest).toBeEnabled();
    await page.getByRole('button', { name: 'Next level' }).click();
    const heading = page.getByRole('heading', { name: 'Living Forest' });
    await expect(heading).toBeVisible();
    await expect(phase).toHaveText('Level: ready');
    await expect(position).toHaveText('Location: Fern Grove');
    await expect(portal).toHaveText('Exit portal: Locked');
    await page.getByRole('button', { name: 'Start level' }).click();
    for (let i = 0; i < 3; i++) {
      await activate.click();
      await right.click();
    }
    await page.getByRole('button', { name: 'Enter portal' }).click();
    await expect(page.getByTestId('puzzle-status')).toHaveText(
      'Living Forest complete!',
    );
    await page.getByRole('button', { name: 'Replay level' }).click();
    await expect(position).toHaveText('Location: Fern Grove');
    await expect(portal).toHaveText('Exit portal: Locked');
    await page.getByRole('button', { name: 'Rhythm Bridge' }).click();
    await expect(phase).toHaveText('Level: ready');
    await expect(position).toHaveText('Location: West');
    await expect(forest).toBeEnabled();
    console.log('PQ06_ADVENTURE_FALLBACK=PASS');
  } finally {
    await app.close();
  }
});

test('switches between procedural worlds in static 3D', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '.'],
  });
  try {
    const page = await app.firstWindow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const status = page.getByTestId('world-status');
    await expect(status).toHaveText('3D preview · Static mode');
    const canvas = page.locator('.world-viewport canvas');
    const right = page.getByRole('button', { name: 'Move right' });
    const activate = page.getByRole('button', { name: 'Activate crystal' });
    await page.getByRole('button', { name: 'Start level' }).click();
    for (let i = 0; i < 3; i++) {
      await activate.click();
      await right.click();
    }
    await page.getByRole('button', { name: 'Enter portal' }).click();
    const bridge = await canvas.screenshot();
    await page.getByRole('button', { name: 'Next level' }).click();
    await expect(status).toHaveText('3D preview · Static mode');
    await expect
      .poll(async () => !(await canvas.screenshot()).equals(bridge))
      .toBe(true);
    await page.getByRole('button', { name: 'Start level' }).click();
    for (let i = 0; i < 3; i++) {
      await activate.click();
      await right.click();
    }
    await page.getByRole('button', { name: 'Enter portal' }).click();
    await expect(page.getByTestId('level-phase')).toHaveText('Level: complete');
    await page.getByRole('button', { name: 'Rhythm Bridge' }).click();
    await expect(status).toHaveText('3D preview · Static mode');
    await expect(canvas).toBeVisible();
    console.log('PQ06_FOREST_3D=PASS');
  } finally {
    await app.close();
  }
});

async function reachTemple(page: Page): Promise<void> {
  const temple = page.getByRole('button', { name: 'Forgotten Temple' });
  const right = page.getByRole('button', { name: 'Move right' });
  const activate = page.getByRole('button', { name: 'Activate crystal' });
  for (let level = 0; level < 2; level++) {
    await expect(temple).toBeDisabled();
    await page.getByRole('button', { name: 'Start level' }).click();
    for (let i = 0; i < 3; i++) {
      await activate.click();
      await right.click();
    }
    await expect(temple).toBeDisabled();
    await page.getByRole('button', { name: 'Enter portal' }).click();
    await page.getByRole('button', { name: 'Next level' }).click();
  }
  await expect(temple).toBeEnabled();
  const heading = page.getByRole('heading', { name: 'Forgotten Temple' });
  await expect(heading).toBeVisible();
}

test('solves the temple after a safe retry without WebGL', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--disable-webgl', '.'],
  });
  try {
    const page = await app.firstWindow();
    await reachTemple(page);
    await expect(page.getByTestId('world-static')).toBeVisible();
    await expect(page.getByTestId('rune-clue')).toContainText('3, 4, 6');
    const progress = page.getByTestId('puzzle-progress');
    const status = page.getByTestId('puzzle-status');
    const portal = page.getByTestId('portal-status');
    await page.getByRole('button', { name: 'Start level' }).click();
    await page.keyboard.press('e');
    await expect(status).toContainText('Incorrect sequence');
    await expect(progress).toHaveText('Runes: 0 / 3');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('e');
    await expect(progress).toHaveText('Runes: 1 / 3');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('e');
    await expect(progress).toHaveText('Runes: 2 / 3');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(status).toContainText('Exit locked');
    await expect(portal).toHaveText('Exit portal: Locked');
    await page.getByRole('button', { name: 'Activate rune' }).click();
    await expect(portal).toHaveText('Exit portal: Open');
    await page.getByRole('button', { name: 'Move right' }).click();
    await page.getByRole('button', { name: 'Enter portal' }).click();
    await expect(status).toHaveText('Forgotten Temple complete!');
    await page.getByRole('button', { name: 'Replay level' }).click();
    await expect(progress).toHaveText('Runes: 0 / 3');
    await expect(portal).toHaveText('Exit portal: Locked');
    console.log('PQ07_TEMPLE_SEQUENCE=PASS');
  } finally {
    await app.close();
  }
});

test('renders temple progression and replay in static 3D', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '.'],
  });
  try {
    const page = await app.firstWindow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await reachTemple(page);
    await expect(page.getByTestId('world-status')).toHaveText(
      '3D preview · Static mode',
    );
    const canvas = page.locator('.world-viewport canvas');
    await expect(canvas).toBeVisible();
    await page.getByRole('button', { name: 'Start level' }).click();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    const before = await canvas.screenshot();
    await page.keyboard.press('e');
    await expect(page.getByTestId('portal-status')).toHaveText(
      'Exit portal: Open',
    );
    await expect
      .poll(async () => !(await canvas.screenshot()).equals(before))
      .toBe(true);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('e');
    await expect(page.getByTestId('level-phase')).toHaveText('Level: complete');
    await page.getByRole('button', { name: 'Replay level' }).click();
    await expect(page.getByTestId('portal-status')).toHaveText(
      'Exit portal: Locked',
    );
    console.log('PQ07_TEMPLE_3D=PASS');
  } finally {
    await app.close();
  }
});

async function reachGateway(page: Page): Promise<void> {
  await reachTemple(page);
  const gateway = page.getByRole('button', { name: 'Celestial Gateway' });
  await expect(gateway).toBeDisabled();
  await page.getByRole('button', { name: 'Start level' }).click();
  for (const key of [
    'ArrowRight',
    'e',
    'ArrowLeft',
    'e',
    'ArrowRight',
    'ArrowRight',
    'e',
    'ArrowRight',
  ]) {
    await page.keyboard.press(key);
  }
  await expect(gateway).toBeDisabled();
  await page.keyboard.press('e');
  await expect(gateway).toBeEnabled();
  await page.getByRole('button', { name: 'Next level' }).click();
  await expect(
    page.getByRole('heading', { name: 'Celestial Gateway' }),
  ).toBeVisible();
}

test('completes the adventure and replays with WebGL disabled', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--disable-webgl', '.'],
  });
  try {
    const page = await app.firstWindow();
    await reachGateway(page);
    await expect(page.getByTestId('world-static')).toBeVisible();
    await expect(page.getByTestId('constellation-clue')).toContainText(
      '2, 3, 5',
    );
    await page.getByRole('button', { name: 'Project status' }).click();
    await page.getByRole('button', { name: 'Pause simulation' }).click();
    await page.getByRole('button', { name: 'Start level' }).click();
    const align = page.getByRole('button', { name: 'Align constellation' });
    const progress = page.getByTestId('puzzle-progress');
    const status = page.getByTestId('puzzle-status');
    const portal = page.getByTestId('portal-status');
    const phase = page.getByTestId('level-phase');
    const complete = page.getByTestId('adventure-complete');
    const right = page.getByRole('button', { name: 'Move right' });
    await align.click();
    await right.click();
    await align.click();
    await expect(status).toContainText('Incorrect alignment');
    await expect(progress).toHaveText('Constellations: 0 / 3');
    await right.click();
    await right.click();
    await expect(portal).toHaveText('Exit portal: Locked');
    await expect(status).toContainText('Exit locked');
    await page.getByRole('region', { name: 'Constellation puzzle' }).focus();
    for (const key of [
      'ArrowLeft',
      'ArrowLeft',
      'e',
      'ArrowRight',
      'ArrowRight',
      'e',
      'ArrowLeft',
      'e',
    ]) {
      await page.keyboard.press(key);
    }
    await expect(progress).toHaveText('Constellations: 3 / 3');
    await expect(portal).toHaveText('Exit portal: Open');
    await expect(complete).toHaveCount(0);
    await right.click();
    await right.click();
    await expect(phase).toHaveText('Level: playing');
    await page.getByRole('button', { name: 'Enter portal' }).click();
    await expect(complete).toContainText('Adventure complete!');
    await expect(page.getByRole('button', { name: 'Next level' })).toHaveCount(
      0,
    );
    await page.getByRole('button', { name: 'Replay level' }).click();
    await expect(complete).toHaveCount(0);
    await expect(portal).toHaveText('Exit portal: Locked');
    await expect(progress).toHaveText('Constellations: 0 / 3');
    await expect(
      page.getByRole('button', { name: 'Forgotten Temple' }),
    ).toBeEnabled();
    for (const key of [
      'e',
      'ArrowRight',
      'ArrowRight',
      'e',
      'ArrowLeft',
      'e',
      'ArrowRight',
      'ArrowRight',
      'e',
    ]) {
      await page.keyboard.press(key);
    }
    await expect(complete).toBeVisible();
    await page.getByRole('button', { name: 'Replay adventure' }).click();
    await expect(
      page.getByRole('heading', { name: 'Rhythm Bridge' }),
    ).toBeVisible();
    await expect(phase).toHaveText('Level: ready');
    await expect(
      page.getByRole('button', { name: 'Celestial Gateway' }),
    ).toBeDisabled();
    await expect(complete).toHaveCount(0);
    console.log('PQ08_GATEWAY_FALLBACK=PASS');
  } finally {
    await app.close();
  }
});

test('renders the gateway and final alignment in reduced-motion 3D', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '.'],
  });
  try {
    const page = await app.firstWindow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await reachGateway(page);
    await expect(page.getByTestId('world-status')).toHaveText(
      '3D preview · Static mode',
    );
    const canvas = page.locator('.world-viewport canvas');
    await expect(canvas).toBeVisible();
    await page.getByRole('button', { name: 'Start level' }).click();
    for (const key of ['e', 'ArrowRight', 'ArrowRight', 'e', 'ArrowLeft']) {
      await page.keyboard.press(key);
    }
    const before = await canvas.screenshot();
    await page.keyboard.press('e');
    await expect(page.getByTestId('portal-status')).toHaveText(
      'Exit portal: Open',
    );
    await expect
      .poll(async () => !(await canvas.screenshot()).equals(before))
      .toBe(true);
    for (const key of ['ArrowRight', 'ArrowRight', 'e']) {
      await page.keyboard.press(key);
    }
    await expect(page.getByTestId('adventure-complete')).toBeVisible();
    await page.getByRole('button', { name: 'Replay level' }).click();
    await expect(page.getByTestId('portal-status')).toHaveText(
      'Exit portal: Locked',
    );
    console.log('PQ08_GATEWAY_3D=PASS');
  } finally {
    await app.close();
  }
});

test('guides first launch and exposes sound and progress controls', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--disable-webgl', '.'],
  });
  try {
    const page = await app.firstWindow();
    await expect(page.getByTestId('sound-toggle')).toBeVisible();
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    const onboarding = page.getByTestId('onboarding');
    await expect(onboarding).toBeVisible();
    await expect(page.getByTestId('adventure-progress')).toHaveText(
      'World 1 of 4',
    );
    const sound = page.getByTestId('sound-toggle');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await expect(sound).toHaveText('Sound off');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('begin-adventure').click();
    await expect(onboarding).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: 'Rhythm Bridge' }),
    ).toBeFocused();
    await page.reload();
    await expect(page.getByTestId('onboarding')).toHaveCount(0);
    await page.getByRole('button', { name: 'How to play' }).click();
    await expect(onboarding).toBeVisible();
    await expect(onboarding).toBeFocused();
    await page.getByTestId('begin-adventure').click();
    await expect(onboarding).toHaveCount(0);
    console.log('PQ09_ONBOARDING=PASS');
  } finally {
    await app.close();
  }
});

test('animates level changes and keeps audio controls live', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '.'],
  });
  try {
    const page = await app.firstWindow();
    await expect(page.getByTestId('sound-toggle')).toBeVisible();
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await page.getByTestId('begin-adventure').click();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const sound = page.getByTestId('sound-toggle');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Start level' }).click();
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Activate crystal' }).click();
      await page.getByRole('button', { name: 'Move right' }).click();
    }
    await page.getByRole('button', { name: 'Enter portal' }).click();
    await page.getByRole('button', { name: 'Next level' }).click();
    await expect(page.locator('.level-heading')).toHaveCSS(
      'animation-name',
      'level-in',
    );
    const forest = page.getByRole('button', { name: 'Living Forest' });
    await expect(forest).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('.puzzle-controls')).toBeFocused();
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'Start level' }).click();
    await page.getByRole('button', { name: 'Activate crystal' }).click();
    await expect(page.getByTestId('puzzle-progress')).toHaveText(
      'Crystals: 1 / 3',
    );
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: 'Rhythm Bridge' }).click();
    await expect(page.locator('.level-heading')).toHaveCSS(
      'animation-name',
      'none',
    );
    console.log('PQ09_UI_UX=PASS');
  } finally {
    await app.close();
  }
});
