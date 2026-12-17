import { test, expect, _electron as electron } from '@playwright/test';

test('desktop shell exposes safe session info and keyboard-accessible status', async () => {
  const app = await electron.launch({ args: ['.'] });
  try {
    const page = await app.firstWindow();
    await expect(page.getByRole('heading', { name: 'A world shaped by rhythm.' })).toBeVisible();
    const button = page.getByRole('button', { name: 'Project status' });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Mode: simulation · Camera disabled')).toBeVisible();
    const info = await page.evaluate(async () => {
      const api = (window as unknown as { pulseQuest: { getSessionInfo(): Promise<unknown> } }).pulseQuest;
      return api.getSessionInfo();
    });
    expect(info).toEqual({ mode: 'simulation', cameraEnabled: false });
    expect(await page.evaluate(() => typeof (window as unknown as { require?: unknown }).require)).toBe('undefined');
  } finally {
    await app.close();
  }
});
