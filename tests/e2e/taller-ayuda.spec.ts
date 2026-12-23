import { expect, test } from '@playwright/test';

test('Taller: cada sección explica qué es y Tapiz funciona sin proyecto abierto', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.getByRole('button', { name: 'Taller' }).click();

  // Contadores vacío: debe explicar qué es un contador y cómo se usa.
  await page.getByRole('button', { name: /^Contadores/ }).click();
  await expect(page.getByText('Un contador es un número que sube o baja')).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/taller-contadores-explicado.png' });
  await page.keyboard.press('Escape');

  // Tapiz sin ningún proyecto abierto (la Serpiente de ejemplo no está abierta al iniciar).
  await page.getByRole('button', { name: /^Imagen a tapiz/ }).click();
  await expect(page.getByText('Convierte una imagen en un tapiz')).toBeVisible();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Elegir foto' }).click()]);
  await chooser.setFiles('tests/fixtures/bandera.png');
  await expect(page.getByText(/puntos × \d+ filas/)).toBeVisible();
  await expect(page.getByText('No tienes un proyecto abierto')).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/taller-tapiz-sin-proyecto.png' });
  await page.getByRole('button', { name: 'Crear un proyecto nuevo con este tapiz' }).click();
  await expect(page.getByRole('tab', { name: 'Piezas' })).toBeVisible();
  expect(errors).toEqual([]);
});
