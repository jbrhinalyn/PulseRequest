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
