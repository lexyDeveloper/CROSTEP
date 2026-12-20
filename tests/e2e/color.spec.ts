import { expect, test } from '@playwright/test';

test('cambiar de color es un solo toque y queda vigente', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.getByRole('button', { name: /Nuevo proyecto/ }).first().click();
  await page.getByLabel('Nombre del proyecto').fill('Colores');
  await page.getByRole('button', { name: 'Muñeco básico' }).click();
  await expect(page.getByRole('tab', { name: 'Piezas' })).toBeVisible();

  // el proyecto trae un solo color: se agrega otro en Materiales y se vuelve a Piezas
  await page.getByRole('tab', { name: 'Materiales' }).click();
  await page.getByRole('button', { name: /Añadir color|Agregar color/ }).click();
  await page.getByRole('tab', { name: 'Piezas' }).click();
  const group = page.getByRole('group', { name: 'Color' });
  await expect(group).toBeVisible();
  const buttons = group.getByRole('button');
  expect(await buttons.count()).toBeGreaterThan(1);
  const second = buttons.nth(1);
  await expect(second).toHaveAttribute('aria-pressed', 'false');
  await second.click();
  // un solo toque: aparece el cambio en la secuencia y esa muestra queda marcada como vigente
  await expect(second).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: /Eliminar|Borrar/ }).filter({ hasText: /Cambiar a/ })).toHaveCount(1);
  await page.screenshot({ path: 'docs/capturas/recorrido/cambio-de-color.png' });
  expect(errors).toEqual([]);
});
