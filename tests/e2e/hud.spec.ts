import { test, expect, _electron as electron } from '@playwright/test';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const electronExecutable = createRequire(resolve('package.json'))(
  'electron',
) as string;

test('presents premium HUD indicators derived from adventure and puzzle state', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '.'],
  });
  try {
    const page = await app.firstWindow();
    const begin = page.getByTestId('begin-adventure');
    if (await begin.isVisible().catch(() => false)) {
      await begin.click();
    }
    await expect(
      page.getByRole('heading', { name: 'Rhythm Bridge' }),
    ).toBeVisible();

    const track = page.locator('.adventure-track li');
    await expect(track).toHaveCount(4);
    await expect(track.nth(0)).toHaveClass(/is-current/);
    await expect(track.nth(0)).toHaveAttribute('aria-current', 'step');
    await expect(track.nth(0)).toHaveAttribute(
      'aria-label',
      'Rhythm Bridge — current',
    );
    for (const i of [1, 2, 3]) {
      await expect(track.nth(i)).toHaveClass(/is-locked/);
    }
    await expect(track.nth(3)).toHaveAttribute(
      'aria-label',
      'Celestial Gateway — locked',
    );

    const navButtons = page.locator('.level-nav button');
    await expect(navButtons).toHaveCount(4);
    await expect(page.locator('.level-nav button.is-locked')).toHaveCount(3);
    await expect(page.locator('.level-nav button.is-complete')).toHaveCount(0);

    const meter = page.getByRole('progressbar', { name: 'Puzzle progress' });
    await expect(meter).toHaveAttribute('aria-valuemax', '3');
    await expect(meter).toHaveAttribute('aria-valuenow', '0');
    await expect(meter).toHaveAttribute('aria-valuetext', 'Crystals: 0 / 3');
    await expect(page.getByTestId('puzzle-progress')).toHaveText(
      'Crystals: 0 / 3',
    );
    await expect(page.getByTestId('portal-status')).toHaveText(
      'Exit portal: Locked',
    );
    await expect(page.getByTestId('portal-status')).not.toHaveClass(/is-open/);
    await expect(page.locator('#puzzle-help')).toBeVisible();

    await page.getByRole('button', { name: 'Start level' }).click();
    await page.keyboard.press('e');
    await expect(meter).toHaveAttribute('aria-valuenow', '1');
    await expect(meter).toHaveAttribute('aria-valuetext', 'Crystals: 1 / 3');
    const fillWidth = await page
      .locator('.progress-fill')
      .evaluate((el) => parseFloat(getComputedStyle(el).width));
    const meterWidth = await page
      .locator('.progress-meter')
      .evaluate((el) => el.clientWidth);
    expect(fillWidth).toBeGreaterThan(meterWidth * 0.25);
    expect(fillWidth).toBeLessThan(meterWidth * 0.45);
    await expect(page.getByTestId('portal-status')).toHaveText(
      'Exit portal: Locked',
    );
    console.log('PQ14_HUD_INDICATORS=PASS');
  } finally {
    await app.close();
  }
});

test('updates HUD completion, portal and world states after a level', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '.'],
  });
  try {
    const page = await app.firstWindow();
    const begin = page.getByTestId('begin-adventure');
    if (await begin.isVisible().catch(() => false)) {
      await begin.click();
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const track = page.locator('.adventure-track li');
    const portal = page.getByTestId('portal-status');
    const meter = page.getByRole('progressbar', { name: 'Puzzle progress' });

    await page.getByRole('button', { name: 'Start level' }).click();
    for (const key of ['e', 'ArrowRight', 'e', 'ArrowRight', 'e']) {
      await page.keyboard.press(key);
    }
    await expect(meter).toHaveAttribute('aria-valuenow', '3');
    await expect(portal).toHaveText('Exit portal: Open');
    await expect(portal).toHaveClass(/is-open/);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('e');
    await expect(page.getByTestId('level-phase')).toHaveText('Level: complete');

    await expect(track.nth(0)).toHaveClass(/is-complete/);
    await expect(track.nth(0)).toHaveAttribute(
      'aria-label',
      'Rhythm Bridge — completed',
    );
    await expect(track.nth(1)).not.toHaveClass(/is-locked/);
    await expect(page.locator('.level-nav button.is-complete')).toHaveCount(1);
    await expect(page.locator('.level-nav button.is-locked')).toHaveCount(2);

    const next = page.getByRole('button', { name: 'Next level' });
    await expect(next).toHaveClass(/hud-next/);
    await next.click();
    await expect(page.getByTestId('adventure-progress')).toHaveText(
      'World 2 of 4',
    );
    await expect(
      page.getByRole('heading', { name: 'Living Forest' }),
    ).toBeVisible();
    await expect(track.nth(1)).toHaveClass(/is-current/);
    await expect(track.nth(1)).toHaveAttribute(
      'aria-label',
      'Living Forest — current',
    );
    await expect(page.getByTestId('puzzle-progress')).toHaveText(
      'Crystals: 0 / 3',
    );

    // Living Forest — any order
    await page.getByRole('button', { name: 'Start level' }).click();
    for (const key of [
      'e',
      'ArrowRight',
      'e',
      'ArrowRight',
      'e',
      'ArrowRight',
      'e',
    ]) {
      await page.keyboard.press(key);
    }
    await expect(page.getByTestId('level-phase')).toHaveText('Level: complete');
    await expect(track.nth(1)).toHaveClass(/is-complete/);
    await expect(page.locator('.level-nav button.is-locked')).toHaveCount(1);
    await page.getByRole('button', { name: 'Next level' }).click();

    // Forgotten Temple — rune sequence: center, west, east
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
      'e',
    ]) {
      await page.keyboard.press(key);
    }
    await expect(page.getByTestId('level-phase')).toHaveText('Level: complete');
    await expect(track.nth(2)).toHaveClass(/is-complete/);
    await page.getByRole('button', { name: 'Next level' }).click();

    // Celestial Gateway — constellation sequence: west, east, center
    await page.getByRole('button', { name: 'Start level' }).click();
    for (const key of [
      'ArrowLeft',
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
    await expect(page.getByTestId('level-phase')).toHaveText('Level: complete');

    // All four segments completed, including the final world
    await expect(page.locator('.adventure-track li.is-complete')).toHaveCount(
      4,
    );
    await expect(page.locator('.level-nav button.is-complete')).toHaveCount(4);
    for (const [i, label] of [
      [0, 'Rhythm Bridge — completed'],
      [1, 'Living Forest — completed'],
      [2, 'Forgotten Temple — completed'],
      [3, 'Celestial Gateway — completed'],
    ] as const) {
      await expect(track.nth(i)).toHaveAttribute('aria-label', label);
    }
    await expect(page.getByTestId('adventure-complete')).toContainText(
      'Adventure complete!',
    );
    await expect(page.locator('.completion-card')).toBeVisible();

    // Adventure replay restores correct locked/current indicators
    await page.getByRole('button', { name: 'Replay adventure' }).click();
    await expect(page.locator('.adventure-track li.is-complete')).toHaveCount(
      0,
    );
    await expect(page.locator('.adventure-track li.is-locked')).toHaveCount(3);
    await expect(track.nth(0)).toHaveClass(/is-current/);
    await expect(track.nth(0)).toHaveAttribute(
      'aria-label',
      'Rhythm Bridge — current',
    );
    console.log('PQ14_HUD_COMPLETION=PASS');
  } finally {
    await app.close();
  }
});
