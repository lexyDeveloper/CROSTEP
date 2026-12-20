import { expect, test } from '@playwright/test';

test('felicitación al terminar una pieza: confeti, XP, racha y se puede cerrar', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.getByRole('button', { name: 'Taller' }).click();
  await page.getByRole('button', { name: /Ajustes/ }).click();
  await page.getByRole('button', { name: '¡Pieza terminada!' }).click();
  const dlg = page.getByRole('dialog', { name: '¡Pieza terminada!' });
  await expect(dlg).toBeVisible();
  await expect(dlg.getByText('+50 XP')).toBeVisible();
  await expect(dlg.getByText(/Racha de 1 día/)).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/felicitacion-pieza.png' });
  await dlg.getByRole('button', { name: '¡Seguir tejiendo!' }).click();
  await expect(dlg).toHaveCount(0);
  expect(errors).toEqual([]);
});
