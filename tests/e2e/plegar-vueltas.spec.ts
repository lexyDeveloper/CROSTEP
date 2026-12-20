import { expect, test } from '@playwright/test';

test('la lista de vueltas se pliega, deja más espacio a los puntos y se recuerda', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.locator('main').getByText('Serpiente simple').first().click();
  await page.getByRole('button', { name: /^Diseñar/ }).click();
  await page.getByRole('tab', { name: 'Piezas' }).click();

  const list = page.locator('#rounds-list');
  const panel = page.locator('.editor > .panel');
  await expect(list).toBeVisible();
  const altoAbierto = (await panel.boundingBox())!.height;
  await page.screenshot({ path: 'docs/capturas/recorrido/vueltas-desplegadas.png' });

  await page.getByRole('button', { name: 'Ocultar las vueltas registradas' }).click();
  await expect(list).toHaveCount(0);
  const barra = page.locator('.foldbar');
  await expect(barra).toBeVisible();
  await expect(barra).toContainText('Ver las 32 vueltas');
  const altoPlegado = (await panel.boundingBox())!.height;
  expect(altoPlegado).toBeGreaterThan(altoAbierto + 60);
  await page.screenshot({ path: 'docs/capturas/recorrido/vueltas-plegadas.png' });

  // La preferencia sobrevive a un cambio de pantalla y a recargar.
  await page.reload();
  await page.getByRole('button', { name: /^Diseñar/ }).click();
  await page.getByRole('tab', { name: 'Piezas' }).click();
  await expect(page.locator('.foldbar')).toBeVisible();

  await page.locator('.foldbar').click();
  await expect(page.locator('#rounds-list')).toBeVisible();
  expect(errors).toEqual([]);
});
