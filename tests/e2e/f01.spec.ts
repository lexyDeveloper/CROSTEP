import { expect, test } from '@playwright/test';

test('F01: crear proyecto, paleta y registrar una esfera (CSP activa, sin errores de consola)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Teje, registra/ })).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/01-bienvenida.png' });
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click(); // recorrido guiado del primer uso
  await expect(page.getByText('Serpiente simple').first()).toBeVisible(); // ejemplo instalado en el primer uso
  await page.screenshot({ path: 'docs/capturas/02-biblioteca-con-ejemplo.png' });
  await page.getByRole('button', { name: /Nuevo proyecto/ }).first().click();
  await page.getByLabel('Nombre del proyecto').fill('Osito ñandú');
  await page.getByRole('button', { name: 'Desde cero' }).click();
  await expect(page.getByRole('tab', { name: 'Piezas' })).toBeVisible();
  await page.getByRole('button', { name: /Añadir pieza/ }).first().click();
  // Sugerencia: aplicar 3 veces
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await expect(page.getByText(/V3/).first()).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/03-editor.png' });
  expect(errors).toEqual([]);
});
