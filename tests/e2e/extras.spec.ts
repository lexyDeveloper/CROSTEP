import { expect, test } from '@playwright/test';

test('Taller › Color y precio: armonías, daltonismo y precio', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.locator('main').getByText('Serpiente simple').first().click();
  await page.getByRole('button', { name: 'Taller' }).click();
  await page.getByRole('button', { name: /Color y precio/ }).click();

  await expect(page.getByText('Colores de tu proyecto')).toBeVisible();
  await expect(page.getByText('Así se ve con daltonismo').first()).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/extras-colores.png' });

  // Precio: (60 + 15 + 5×50) × 1.30 = 422.5
  await page.getByText('Precio de un producto terminado').click();
  await expect(page.getByText('Precio sugerido: 422.5')).toBeVisible();
  expect(errors).toEqual([]);
});
