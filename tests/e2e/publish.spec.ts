import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { dismissCelebration } from './helpers.ts';

test('F05–F07: generar PDF, exportar .crostep sellado y armar paquete de venta', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click(); // recorrido guiado del primer uso
  await page.getByRole('button', { name: /Nuevo proyecto/ }).first().click();
  await page.getByLabel('Nombre del proyecto').fill('Muneco de prueba');
  await page.getByRole('button', { name: 'Muñeco básico' }).click();
  await expect(page.getByRole('tab', { name: 'Piezas' })).toBeVisible();
  await page.getByRole('button', { name: 'Publicar' }).click();

  // PDF
  const dl = page.waitForEvent('download', { timeout: 60000 });
  await page.getByRole('button', { name: 'Generar PDF' }).click();
  const pdf = await dl;
  await dismissCelebration(page);
  const path = await pdf.path();
  const head = readFileSync(path).subarray(0, 5).toString();
  expect(head).toBe('%PDF-');
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
  await page.screenshot({ path: 'docs/capturas/05-publicar-pdf.png' });

  // Editor de páginas
  await page.getByRole('button', { name: 'Editar páginas' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/06-editor-paginas.png' });
  await page.getByRole('button', { name: 'Cerrar' }).click();

  // Archivo sellado: contraseña débil se rechaza, fuerte se acepta
  await page.getByRole('tab', { name: 'Archivo' }).click();
  await page.getByLabel(/Sellado/).check();
  await page.getByLabel(/Contraseña \(mínimo/).fill('corta');
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel(/Contraseña \(mínimo/).fill('un-hilo-muy-largo-y-bonito-91');
  const dl2 = page.waitForEvent('download', { timeout: 60000 });
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  const f = await dl2;
  await dismissCelebration(page);
  expect(f.suggestedFilename()).toMatch(/\.crostep$/);
  const bytes = readFileSync((await f.path())!);
  expect(bytes.includes(Buffer.from('Muneco de prueba'))).toBe(false); // cifrado: el título no aparece en claro
  await page.screenshot({ path: 'docs/capturas/07-publicar-archivo.png' });

  // Venta
  await page.getByRole('tab', { name: 'Venta' }).click();
  await page.screenshot({ path: 'docs/capturas/08-publicar-venta.png', fullPage: false });
  expect(errors).toEqual([]);
});
