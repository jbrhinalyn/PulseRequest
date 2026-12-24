import { test, expect, _electron as electron } from '@playwright/test';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const electronExecutable = createRequire(resolve('package.json'))(
  'electron',
) as string;

test('keeps all data local and never touches devices or the network', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--disable-webgl', '.'],
  });
  try {
    const page = await app.firstWindow();
    await page.addInitScript(() => {
      const calls: string[] = [];
      (window as unknown as { __mediaCalls: string[] }).__mediaCalls = calls;
      const wrap = (target: Record<string, unknown>, name: string): void => {
        const original = target[name];
        if (typeof original === 'function') {
          target[name] = (...args: unknown[]) => {
            calls.push(name);
            return (original as (...a: unknown[]) => unknown).apply(
              target,
              args,
            );
          };
        }
      };
      const devices = navigator.mediaDevices;
      if (devices) {
        for (const name of [
          'getUserMedia',
          'enumerateDevices',
          'getDisplayMedia',
        ]) {
          wrap(devices as unknown as Record<string, unknown>, name);
        }
      }
      wrap(navigator as unknown as Record<string, unknown>, 'sendBeacon');
    });
    await expect(
      page.getByRole('heading', { name: 'A world shaped by rhythm.' }),
    ).toBeVisible();
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await page.getByRole('button', { name: 'Project status' }).click();
    await expect(page.getByTestId('signal-status')).toHaveText(
      /Synthetic stream (active|unavailable)/,
    );
    await page.getByRole('button', { name: 'Start level' }).click();
    await page.getByRole('button', { name: 'Activate crystal' }).click();
    await expect(page.getByTestId('puzzle-progress')).toHaveText(
      'Crystals: 1 / 3',
    );
    await page.getByTestId('sound-toggle').click();
    await page.getByTestId('sound-toggle').click();

    const resources = await page.evaluate(() =>
      performance.getEntriesByType('resource').map((entry) => entry.name),
    );
    for (const name of resources) {
      expect(name.startsWith('file:') || name.startsWith('data:')).toBe(true);
    }
    expect(
      await page.evaluate(
        () => (window as unknown as { __mediaCalls: string[] }).__mediaCalls,
      ),
    ).toEqual([]);
    expect(await page.evaluate(() => document.cookie)).toBe('');

    const stored = await page.evaluate(() => {
      const out: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key !== null) {
          out[key] = localStorage.getItem(key) ?? '';
        }
      }
      return out;
    });
    expect(Object.keys(stored)).toEqual(['pulsequest.preferences']);
    const prefs = JSON.parse(
      stored['pulsequest.preferences'] ?? '{}',
    ) as Record<string, unknown>;
    expect(Object.keys(prefs).sort()).toEqual([
      'onboarded',
      'reduceMotion',
      'sound',
    ]);
    for (const value of Object.values(prefs)) {
      expect(typeof value).toBe('boolean');
    }

    expect(await page.evaluate(() => window.open('https://example.com'))).toBe(
      null,
    );
    await page.evaluate(() => {
      window.location.href = 'https://example.com/';
    });
    await page.waitForTimeout(500);
    expect(page.url().startsWith('file:')).toBe(true);
    console.log('PQ10_PRIVACY=PASS');
  } finally {
    await app.close();
  }
});

test('supports full keyboard operation with visible focus and no traps', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--disable-webgl', '.'],
  });
  try {
    const page = await app.firstWindow();
    await expect(
      page.getByRole('heading', { name: 'A world shaped by rhythm.' }),
    ).toBeVisible();
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    const onboarding = page.getByTestId('onboarding');
    const help = page.getByRole('button', { name: 'How to play' });
    const sound = page.getByTestId('sound-toggle');
    await help.focus();
    await page.keyboard.press('Enter');
    await expect(onboarding).toBeVisible();
    await expect(onboarding).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(onboarding).toHaveCount(0);
    await expect(help).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(onboarding).toBeVisible();
    await page.getByTestId('begin-adventure').focus();
    await page.keyboard.press('Enter');
    await expect(onboarding).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: 'Rhythm Bridge' }),
    ).toBeFocused();

    await page.keyboard.press('m');
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await expect(sound).toHaveText('Sound off');
    await page.keyboard.press('m');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');

    await page.evaluate(() => {
      for (let i = 0; i < 3; i++) {
        window.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'm', repeat: true }),
        );
      }
    });
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('m');
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('m');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');

    const skip = page.locator('.skip-link');
    await sound.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(skip).toBeFocused();
    const controls = page.locator('.puzzle-controls');
    await page.keyboard.press('Enter');
    await expect(controls).toBeFocused();

    await page.keyboard.press('Tab');
    const startButton = page.getByRole('button', { name: 'Start level' });
    await expect(startButton).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(controls).toBeFocused();
    await expect(page.getByTestId('level-phase')).toHaveText('Level: playing');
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
      await expect(controls).toBeFocused();
    }
    await expect(page.getByTestId('puzzle-status')).toHaveText(
      'Rhythm Bridge complete!',
    );

    await page.keyboard.press('Tab');
    const replay = page.getByRole('button', { name: 'Replay level' });
    await expect(replay).toBeFocused();
    expect(
      await page.evaluate(
        () => getComputedStyle(document.activeElement!).outlineWidth,
      ),
    ).toBe('3px');

    await page.getByRole('button', { name: 'Project status' }).focus();
    await page.keyboard.press('Enter');
    const pause = page.getByRole('button', { name: 'Pause simulation' });
    await pause.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('signal-status')).toHaveText(
      'Synthetic stream paused',
    );
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('signal-status')).toHaveText(
      'Synthetic stream active',
    );
    console.log('PQ10_KEYBOARD=PASS');
  } finally {
    await app.close();
  }
});

test('honors system and user reduced-motion preferences', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '.'],
  });
  try {
    const page = await app.firstWindow();
    await expect(
      page.getByRole('heading', { name: 'A world shaped by rhythm.' }),
    ).toBeVisible();
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    const status = page.getByTestId('world-status');
    const heading = page.locator('.level-heading');
    const toggle = page.getByTestId('motion-toggle');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(status).toHaveText('3D preview · Static mode');
    await expect(heading).toHaveCSS('animation-name', 'none');

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(status).toHaveText('3D preview · Simulation active');
    await expect(heading).toHaveCSS('animation-name', 'level-in');

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(status).toHaveText('3D preview · Static mode');
    await expect(heading).toHaveCSS('animation-name', 'none');

    await page.getByRole('button', { name: 'Start level' }).click();
    await page.getByRole('button', { name: 'Activate crystal' }).click();
    await expect(page.getByTestId('puzzle-progress')).toHaveText(
      'Crystals: 1 / 3',
    );

    await page.reload();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(status).toHaveText('3D preview · Static mode');
    await expect(heading).toHaveCSS('animation-name', 'none');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(status).toHaveText('3D preview · Simulation active');
    console.log('PQ10_REDUCED_MOTION=PASS');
  } finally {
    await app.close();
  }
});

test('keeps audio optional and puzzle state readable without sound', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--disable-webgl', '.'],
  });
  try {
    const page = await app.firstWindow();
    await expect(
      page.getByRole('heading', { name: 'A world shaped by rhythm.' }),
    ).toBeVisible();
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    const sound = page.getByTestId('sound-toggle');
    await sound.focus();
    await page.keyboard.press('Enter');
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('m');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('m');
    await expect(sound).toHaveAttribute('aria-pressed', 'false');

    await page.getByRole('button', { name: 'Start level' }).click();
    await page.getByRole('button', { name: 'Activate crystal' }).click();
    const progress = page.getByTestId('puzzle-progress');
    const status = page.getByTestId('puzzle-status');
    await expect(progress).toHaveText('Crystals: 1 / 3');
    await expect(status).toContainText('crystal activated');
    await page.getByRole('button', { name: 'Move right' }).click();
    await expect(page.getByTestId('puzzle-position')).toHaveText(
      'Location: Center',
    );
    await sound.focus();
    await page.keyboard.press('Enter');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    console.log('PQ10_AUDIO_ACCESSIBILITY=PASS');
  } finally {
    await app.close();
  }
});

test('never scores or times play and completes with signals paused', async () => {
  const app = await electron.launch({
    executablePath: electronExecutable,
    args: ['--disable-webgl', '.'],
  });
  try {
    const page = await app.firstWindow();
    await expect(
      page.getByRole('heading', { name: 'A world shaped by rhythm.' }),
    ).toBeVisible();
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await page.getByTestId('begin-adventure').click();
    await expect(page.getByTestId('onboarding')).toHaveCount(0);
    await page.getByRole('button', { name: 'Project status' }).click();
    await page.getByRole('button', { name: 'Pause simulation' }).click();
    await expect(page.getByTestId('signal-status')).toHaveText(
      'Synthetic stream paused',
    );

    const region = page.getByRole('region', { name: 'Crystal puzzle' });
    await page.getByRole('button', { name: 'Start level' }).click();
    await region.focus();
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
    await expect(page.getByTestId('puzzle-status')).toHaveText(
      'Rhythm Bridge complete!',
    );
    await expect(
      page.getByText(/score|points|streak|countdown|heart|breath/i),
    ).toHaveCount(0);
    console.log('PQ10_GAMEPLAY_SAFEGUARDS=PASS');
  } finally {
    await app.close();
  }
});
