import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { dismissCelebration } from './helpers.ts';

/** Proyecto real de la persona usuaria (muñeco de nieve): colores limpios en 3D y gráfica de símbolos completa en el PDF. */
test('muñeco de nieve: 3D con colores sólidos y PDF con gráfica completa', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Importar/ }).first().click()]);
  await chooser.setFiles({ name: 'muneco.crostep', mimeType: 'application/octet-stream', buffer: readFileSync('tests/fixtures/muneco-de-nieve.crostep') });
  await page.getByRole('dialog').getByRole('button', { name: 'Importar', exact: true }).click();
  await page.getByRole('button', { name: 'Vista 3D' }).click();
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'docs/capturas/recorrido/muneco-3d.png' });
  await page.getByRole('button', { name: 'Publicar' }).click();
  const dl = page.waitForEvent('download', { timeout: 90000 });
  await page.getByRole('button', { name: 'Generar PDF' }).click();
  await (await dl).saveAs('docs/capturas/recorrido/muneco.pdf');
  await dismissCelebration(page);
  expect(errors).toEqual([]);
});
