import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';

test('Vista 3D: la pieza se dibuja en WebGL con la CSP activa', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click(); // recorrido guiado del primer uso
  await page.getByRole('button', { name: /Nuevo proyecto/ }).first().click();
  await page.getByRole('button', { name: 'Muñeco básico' }).click();
  await expect(page.getByRole('tab', { name: 'Piezas' })).toBeVisible();
  await page.getByRole('button', { name: 'Vista 3D' }).click();
  const canvas = page.getByRole('application');
  await expect(canvas).toBeVisible();
  await expect(page.getByText('Cargando…')).toHaveCount(0, { timeout: 15000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/capturas/04-vista-3d.png' });
  const png = PNG.sync.read(await canvas.screenshot());
  const bg = [png.data[0], png.data[1], png.data[2]];
  let different = 0;
  for (let i = 0; i < png.data.length; i += 4)
    if (Math.abs(png.data[i]! - bg[0]!) + Math.abs(png.data[i + 1]! - bg[1]!) + Math.abs(png.data[i + 2]! - bg[2]!) > 40) different++;
  expect(different).toBeGreaterThan(5000);
  expect(errors).toEqual([]);
});
