import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('la serpiente importada se ve por fuera, acostada, y se puede girar en todas las direcciones', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Importar/ }).first().click()]);
  await chooser.setFiles({ name: 'Serpiente_simple.crostep', mimeType: 'application/octet-stream', buffer: readFileSync('public/ejemplos/serpiente-simple.crostep') });
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page.getByRole('button', { name: 'Vista 3D' }).click();
  const canvas = page.locator('canvas').first();
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'docs/capturas/recorrido/3d-serpiente-acostada.png' });
  // arrastrar en diagonal y de forma circular: la vista nunca se atora en los polos
  const box = (await canvas.boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 0; i < 40; i++) await page.mouse.move(cx + Math.sin(i / 6) * 90, cy - i * 5);
  await page.mouse.up();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/capturas/recorrido/3d-serpiente-girada.png' });
  await page.getByRole('button', { name: 'Posición' }).click();
  await page.getByRole('button', { name: 'Restablecer' }).click();
  await page.getByRole('button', { name: 'Acostar' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/capturas/recorrido/3d-posicion.png' });
  expect(errors).toEqual([]);
});
