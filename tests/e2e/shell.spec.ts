import { test, expect, _electron as electron } from '@playwright/test';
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
      page.getByRole('heading', { name: 'Living world preview' }),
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
