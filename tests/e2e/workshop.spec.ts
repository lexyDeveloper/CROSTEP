import { expect, test } from '@playwright/test';

test('F08: Modo Tejiendo cuenta puntos, avanza de vuelta y guarda el progreso; Taller abre sus secciones', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click(); // recorrido guiado del primer uso
  await page.getByRole('button', { name: /Nuevo proyecto/ }).first().click();
  await page.getByLabel('Nombre del proyecto').fill('Tejiendo prueba');
  await page.getByRole('button', { name: 'Muñeco básico' }).click();
  await expect(page.getByRole('tab', { name: 'Piezas' })).toBeVisible();

  await page.getByRole('button', { name: 'Taller' }).click();
  await page.screenshot({ path: 'docs/capturas/09-taller.png' });
  await page.getByRole('button', { name: /Modo Tejiendo/ }).click();
  const dlg = page.getByRole('dialog', { name: 'Modo Tejiendo' });
  await expect(dlg).toBeVisible();
  const plus = dlg.getByRole('button', { name: 'Un punto más' });
  for (let i = 0; i < 4; i++) await plus.click();
  await expect(dlg.locator('.count')).toContainText('4');
  await dlg.getByRole('button', { name: /Siguiente vuelta/ }).click();
  await expect(dlg.getByText(/Vuelta 2 de/)).toBeVisible();
  await plus.click();
  await page.screenshot({ path: 'docs/capturas/10-modo-tejiendo.png' });
  await dlg.getByRole('button', { name: /Salir/ }).click();

  // el progreso persiste: al reabrir sigue en la vuelta 2 con 1 punto
  await page.getByRole('button', { name: /Modo Tejiendo/ }).click();
  await expect(page.getByText(/Vuelta 2 de/)).toBeVisible();
  await expect(page.locator('.count')).toContainText('1');
  await page.getByRole('button', { name: /Salir/ }).click();

  // calculadoras
  await page.getByRole('button', { name: /Calculadoras/ }).click();
  await expect(page.getByText(/madeja/).first()).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/11-calculadoras.png' });
  await page.getByRole('button', { name: 'Cerrar' }).click();

  // Acerca de: ficha del desarrollador
  await page.getByRole('button', { name: /Acerca de/ }).click();
  await expect(page.getByText('Alexis Gabriel Raya Guillén (alias LEXY)')).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/12-acerca-de.png' });
  expect(errors).toEqual([]);
});
