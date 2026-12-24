import { test, expect, _electron as electron } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const electronExecutable = createRequire(resolve('package.json'))(
  'electron',
) as string;

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name }).click();

async function unlockWorlds(page: Page): Promise<void> {
  for (let lvl = 0; lvl < 2; lvl++) {
    await button(page, 'Start level');
    for (let i = 0; i < 3; i++) {
      await button(page, 'Activate crystal');
      await button(page, 'Move right');
    }
    await button(page, 'Enter portal');
    await button(page, 'Next level');
  }
  await button(page, 'Start level');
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
    'Next level',
  ]) {
    await button(page, name);
  }
  await button(page, 'Start level');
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
    await button(page, name);
  }
}

test('keeps rendering stable across repeated world switches and replays', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '.'],
  });
  try {
    const page = await app.firstWindow();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const status = page.getByTestId('world-status');
    const canvas = page.locator('.world-viewport canvas');
    const glAlive = () =>
      canvas.evaluate((element) => {
        const gl = element.getContext('webgl2');
        return gl !== null && !gl.isContextLost();
      });
    await expect(status).toHaveText('3D preview · Simulation active');
    await unlockWorlds(page);
    await expect(page.getByTestId('adventure-complete')).toBeVisible();

    const titles = [
      'Rhythm Bridge',
      'Living Forest',
      'Forgotten Temple',
      'Celestial Gateway',
    ];
    for (let cycle = 0; cycle < 3; cycle++) {
      for (const title of titles) {
        await page.getByRole('button', { name: title, exact: true }).click();
        await expect(page.getByRole('heading', { name: title })).toBeVisible();
        await expect(status).toHaveText('3D preview · Simulation active');
        await expect(canvas).toBeVisible();
        expect(await glAlive()).toBe(true);
      }
    }
    console.log('PQ11_RENDERING_LIFECYCLE=PASS');

    const phase = page.getByTestId('level-phase');
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Start level' }).click();
      await expect(phase).toHaveText('Level: playing');
      await page.getByRole('button', { name: 'Reset puzzle' }).click();
      await expect(phase).toHaveText('Level: ready');
      await expect(page.getByTestId('puzzle-progress')).toHaveText(
        'Constellations: 0 / 3',
      );
    }
    await button(page, 'Start level');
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
      await button(page, name);
    }
    await expect(page.getByTestId('adventure-complete')).toBeVisible();
    await page.getByRole('button', { name: 'Replay adventure' }).click();
    await expect(
      page.getByRole('heading', { name: 'Rhythm Bridge' }),
    ).toBeVisible();
    await expect(status).toHaveText('3D preview · Simulation active');
    expect(await glAlive()).toBe(true);
    await button(page, 'Start level');
    await button(page, 'Activate crystal');
    await expect(page.getByTestId('puzzle-progress')).toHaveText(
      'Crystals: 1 / 3',
    );
    console.log('PQ11_RESOURCE_CLEANUP=PASS');
  } finally {
    await app.close();
  }
});

test('relaunches cleanly and regresses the full adventure without WebGL', async () => {
  for (let launchIndex = 0; launchIndex < 3; launchIndex++) {
    const app = await electron.launch({
      executablePath: electronExecutable,
      args: ['--disable-webgl', '.'],
    });
    try {
      const page = await app.firstWindow();
      await expect(
        page.getByRole('heading', { name: 'A world shaped by rhythm.' }),
      ).toBeVisible();
      await expect(page.getByTestId('world-static')).toBeVisible();
      const status = page.getByTestId('puzzle-status');
      await button(page, 'Start level');
      for (let i = 0; i < 3; i++) {
        await button(page, 'Activate crystal');
        await button(page, 'Move right');
      }
      await button(page, 'Enter portal');
      await expect(status).toHaveText('Rhythm Bridge complete!');
    } finally {
      await app.close();
    }
  }
  console.log('PQ11_RUNTIME_STABILITY=PASS');

  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--disable-webgl', '.'],
  });
  try {
    const page = await app.firstWindow();
    await unlockWorlds(page);
    await expect(page.getByTestId('adventure-complete')).toContainText(
      'Adventure complete!',
    );
    await page.getByRole('button', { name: 'Replay adventure' }).click();
    await expect(page.getByTestId('adventure-progress')).toHaveText(
      'World 1 of 4',
    );
    await expect(
      page.getByRole('button', { name: 'Celestial Gateway' }),
    ).toBeDisabled();
    console.log('PQ11_REGRESSION=PASS');
  } finally {
    await app.close();
  }
});
