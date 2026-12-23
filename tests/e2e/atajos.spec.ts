import { expect, test } from '@playwright/test';

async function abrirAtajos(page: import('@playwright/test').Page): Promise<void> {
  const d = page.locator('details.shortcuts');
  if (!(await d.evaluate((el) => (el as HTMLDetailsElement).open))) await d.locator('summary').click();
}

test('atajos del editor: anillo mágico de 3, ritmo personalizado, completar y lado del punto', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.getByRole('button', { name: /Nuevo proyecto/ }).first().click();
  await page.getByLabel('Nombre del proyecto').fill('Prueba atajos');
  await page.getByRole('button', { name: 'Desde cero' }).click();
  await expect(page.getByRole('tab', { name: 'Piezas' })).toBeVisible();

  await page.getByRole('button', { name: 'Añadir pieza' }).click();
  await abrirAtajos(page);
  await page.getByRole('button', { name: '3', exact: true }).click();
  await page.screenshot({ path: 'docs/capturas/recorrido/atajos-anillo.png' });
  await page.getByRole('button', { name: 'Empezar con anillo mágico de 3 pb' }).click();
  await expect(page.getByText('V1')).toBeVisible();
  await expect(page.getByText('3 pb').first()).toBeVisible();

  // Vuelta 2: (1 aum) × 3 → 6 puntos
  await abrirAtajos(page);
  await page.getByRole('spinbutton', { name: 'Puntos pb' }).fill('0'); await page.keyboard.press('Tab');
  await page.getByRole('spinbutton', { name: 'Veces', exact: true }).fill('3'); await page.keyboard.press('Tab');
  await page.getByRole('button', { name: /Agregar \(0 pb, 1 aumento\) × 3/ }).click();
  await expect(page.getByText(/\(1 aum\) x 3/)).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/atajos-ritmo.png' });

  // Total buscado 9 → falta 3: completar con pb
  await abrirAtajos(page);
  await page.getByRole('spinbutton', { name: 'Total buscado' }).fill('9'); await page.keyboard.press('Tab');
  await page.getByRole('button', { name: 'Completar con 3 pb' }).click();
  await expect(page.getByText(/Se producen 9 puntos|9 puntos/).first()).toBeVisible();

  // Lado del punto: solo hebra trasera, aplicado a toda la vuelta
  await page.getByRole('button', { name: 'Solo trasera' }).click();
  await page.getByRole('button', { name: 'Aplicar a toda la vuelta' }).click();
  await expect(page.locator('.draft')).toContainText('3 pb hebra trasera');
  await page.screenshot({ path: 'docs/capturas/recorrido/atajos-completar-lado.png' });
  await page.getByRole('button', { name: 'Guardar vuelta' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'V2' })).toHaveCount(1);
  expect(errors).toEqual([]);
});
