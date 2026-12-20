import { expect, test } from '@playwright/test';

test('en el primer uso ya está instalada la Serpiente simple y las lecciones la abren', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await expect(page.getByText('Serpiente simple').first()).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/biblioteca-con-ejemplo.png' });
  await page.getByRole('button', { name: 'Taller' }).click();
  await page.getByRole('button', { name: /Ayuda/ }).click();
  await expect(page.getByText('Lecciones con la Serpiente simple')).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/lecciones.png' });
  await page.getByRole('button', { name: 'Probar' }).nth(1).click();
  await expect(page.getByRole('tab', { name: 'Piezas' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Serpiente si').first()).toBeVisible();
  expect(errors).toEqual([]);
});
