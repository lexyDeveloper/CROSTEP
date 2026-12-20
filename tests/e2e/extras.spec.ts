import { expect, test } from '@playwright/test';

test('Taller › Color, tapiz y precio: armonías, tapiz desde imagen y precio', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.locator('main').getByText('Serpiente simple').first().click();
  await page.getByRole('button', { name: 'Taller' }).click();
  await page.getByRole('button', { name: /Color, tapiz y precio/ }).click();

  await expect(page.getByText('Colores de tu proyecto')).toBeVisible();
  await expect(page.getByText('Así se ve con daltonismo').first()).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/extras-colores.png' });

  // Imagen → tapiz
  await page.getByText('Imagen a tapiz').click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('details', { hasText: 'Imagen a tapiz' }).getByRole('button', { name: 'Elegir foto' }).click()]);
  await chooser.setFiles('tests/fixtures/bandera.png');
  await expect(page.getByText(/puntos × \d+ filas/)).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/extras-tapiz.png' });
  await page.getByRole('button', { name: 'Crear la pieza en este proyecto' }).click();
  await expect(page.getByText(/Pieza «Tapiz» creada con \d+ filas/)).toBeVisible();

  // Precio: (60 + 15 + 5×50) × 1.30 = 422.5
  await page.getByText('Precio de un producto terminado').click();
  await expect(page.getByText('Precio sugerido: 422.5')).toBeVisible();
  expect(errors).toEqual([]);
});
