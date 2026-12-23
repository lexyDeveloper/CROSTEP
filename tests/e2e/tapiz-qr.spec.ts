import { expect, test } from '@playwright/test';

/** El QR de github.com/lexyDeveloper convertido en tapiz: debe poder leerse en la hoja, en el 3D y en el PDF. */
test('imagen QR → tapiz nítido, legible en 3D', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.getByRole('button', { name: 'Taller' }).click();
  await page.getByRole('button', { name: /Imagen a tapiz/ }).click();
  await page.getByLabel('Bordes nítidos (logotipos y QR)').check();
  await page.getByLabel('Puntos de ancho').fill('33');
  await page.getByLabel('Cantidad de colores').fill('2');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Elegir foto' }).click()]);
  await chooser.setFiles('tests/fixtures/qr-github.png');
  const preview = page.locator('canvas').first();
  await expect(page.getByText('33 puntos × 33 filas')).toBeVisible();
  await preview.screenshot({ path: 'docs/capturas/recorrido/tapiz-qr-github.png' });
  await page.getByRole('button', { name: /Crear un proyecto nuevo/ }).click();
  await page.getByRole('button', { name: 'Vista 3D' }).click();
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.waitForTimeout(3500);
  await page.getByRole('button', { name: 'Frente' }).first().click();
  await page.waitForTimeout(800);
  // Sin muestra medida: avisa y supone 20 pts / 10 cm → 33 puntos ≈ 16,5 cm de ancho.
  await expect(page.getByRole('note')).toContainText('Tamaño real aprox.');
  await expect(page.getByRole('note')).toContainText('Aún no mides tu muestra');
  await expect(page.getByRole('note')).toContainText(/16[,.]\d/);
  await page.screenshot({ path: 'docs/capturas/recorrido/tapiz-qr-3d.png' });
  await page.getByRole('button', { name: 'Publicar' }).click();
  const dl = page.waitForEvent('download', { timeout: 90000 });
  await page.getByRole('button', { name: 'Generar PDF' }).click();
  await (await dl).saveAs('docs/capturas/recorrido/tapiz-qr.pdf');
  expect(errors).toEqual([]);
});
