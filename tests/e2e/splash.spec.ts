import { expect, test } from '@playwright/test';

test('la pantalla de carga dura 2 segundos y luego deja ver la app', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const t0 = Date.now();
  await page.goto('/?splash=1');
  const splash = page.locator('.splash');
  await expect(splash).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/capturas/recorrido/pantalla-de-carga.png' });
  await expect(splash).toHaveCount(0, { timeout: 4000 });
  const ms = Date.now() - t0;
  expect(ms).toBeGreaterThanOrEqual(1900);
  expect(ms).toBeLessThan(3600);
  await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('en pruebas automáticas la pantalla de carga se omite', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.splash')).toHaveCount(0);
});
