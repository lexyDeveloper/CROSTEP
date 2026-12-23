import { expect, test } from '@playwright/test';

test('Modo Tejiendo: muestra el punto actual, avanza solo a tu ritmo y recuerda cada pieza', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.getByRole('button', { name: /Nuevo proyecto/ }).first().click();
  await page.getByLabel('Nombre del proyecto').fill('Ritmo');
  await page.getByRole('button', { name: 'Muñeco básico' }).click();
  await page.getByRole('button', { name: 'Taller' }).click();
  await page.getByRole('button', { name: /Modo Tejiendo/ }).click();
  const dlg = page.getByRole('dialog', { name: 'Modo Tejiendo' });

  // Punto actual en lugar de la vista previa de la vuelta siguiente.
  await expect(dlg.getByText(/Punto 1 de \d+/)).toBeVisible();
  await expect(dlg.getByText('Toca ▶ arriba para empezar a tu ritmo.')).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/tejiendo-punto-actual.png' });

  // Avance a mano sigue funcionando.
  await dlg.getByRole('button', { name: 'Un punto más' }).click();
  await expect(dlg.getByText(/Punto 2 de \d+/)).toBeVisible();

  await dlg.getByRole('button', { name: 'Un punto más' }).click();
  await page.screenshot({ path: 'docs/capturas/recorrido/tejiendo-punto-actual-2.png' });
  // Ritmo "Avanzado" (0,9 s): al pulsar ▶ avanza solo.
  await dlg.getByText('Ritmo de avance').click();
  await dlg.getByRole('button', { name: 'Avanzado' }).click();
  await dlg.getByRole('button', { name: 'Reanudar tiempo' }).click();
  await expect(dlg.getByText(/Punto ([4-9]|\d\d) de \d+|Vuelta terminada/)).toBeVisible({ timeout: 8000 });
  await page.screenshot({ path: 'docs/capturas/recorrido/tejiendo-ritmo.png' });

  // Manual: se queda donde está.
  await dlg.getByRole('button', { name: 'Manual', exact: true }).click();
  await page.screenshot({ path: 'docs/capturas/recorrido/tejiendo-manual.png' });
  const before = await dlg.locator('.stitchnow small').first().textContent();
  await page.waitForTimeout(2500);
  expect(await dlg.locator('.stitchnow small').first().textContent()).toBe(before);
  expect(errors).toEqual([]);
});
