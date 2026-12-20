import { expect, test } from '@playwright/test';

test('el resumen de la pieza se entiende y el aviso dice cuál es el problema', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.locator('main').getByText('Serpiente simple').first().click();
  await page.getByRole('button', { name: /^Diseñar/ }).click();
  await page.getByRole('tab', { name: 'Piezas' }).click();
  await expect(page.getByText('32 vueltas · 606 puntos en total')).toBeVisible();
  await page.locator('.warnbox summary').click();
  await expect(page.locator('.warnbox li').first()).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/resumen-con-aviso.png' });
  await expect(page.locator('.warnbox li').first()).toContainText('termina sin cerrar ni rellenar');
  expect(errors).toEqual([]);
});
