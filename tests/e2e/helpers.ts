import type { Page } from '@playwright/test';

/** La felicitación ya no se cierra sola y bloquea unos instantes el botón: aquí se espera y se pulsa, como haría una persona. */
export async function dismissCelebration(page: Page): Promise<void> {
  const dlg = page.locator('dialog.cel[open]');
  try { await dlg.waitFor({ state: 'visible', timeout: 4000 }); } catch { return; }
  const btn = dlg.locator('button.primary');
  await btn.waitFor({ state: 'visible' });
  await page.waitForFunction(() => !(document.querySelector('dialog.cel[open] button.primary') as HTMLButtonElement | null)?.disabled, undefined, { timeout: 5000 });
  await btn.click();
  await dlg.waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined);
}
