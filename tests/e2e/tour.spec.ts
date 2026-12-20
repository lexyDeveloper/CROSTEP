import { expect, test, type Page } from '@playwright/test';

/** La nota debe quedar completa dentro de la pantalla y, si hay bloque resaltado, no taparlo. */
async function assertLayout(page: Page) {
  const vp = page.viewportSize()!;
  const note = await page.locator('.tour .note').boundingBox();
  expect(note).not.toBeNull();
  expect(note!.x).toBeGreaterThanOrEqual(0);
  expect(note!.y).toBeGreaterThanOrEqual(0);
  expect(note!.x + note!.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(note!.y + note!.height).toBeLessThanOrEqual(vp.height + 0.5);
  const spot = (await page.locator('.tour .spot').count()) ? await page.locator('.tour .spot').boundingBox() : null;
  if (spot) {
    const overlap = !(note!.y + note!.height <= spot.y || spot.y + spot.height <= note!.y || note!.x + note!.width <= spot.x || spot.x + spot.width <= note!.x);
    expect(overlap).toBe(false);
  }
}

test('Idioma elegido desde el inicio y recorrido guiado sin proyecto (inglés)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await expect(page.getByText('Elige tu idioma')).toBeVisible();
  await page.getByRole('button', { name: 'Français' }).click();
  await expect(page.getByText('Choisissez votre langue')).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/13-idioma-inicio.png' });
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Crochet, record and publish your patterns' })).toBeVisible();
  await page.getByRole('button', { name: 'Get started' }).click();

  const dlg = page.getByRole('dialog', { name: 'Guided tour' });
  await expect(dlg).toBeVisible();
  await expect(dlg.getByRole('heading', { name: 'A one-minute tour' })).toBeVisible();
  await assertLayout(page);
  await page.screenshot({ path: 'docs/capturas/14-tutorial-1-intro.png' });
  const shots: Record<string, string> = { 'Your open project': '15-tutorial-titulo', 'Create or import': '16-tutorial-crear', Design: '17-tutorial-disenar', Publish: '18-tutorial-publicar', Workshop: '19-tutorial-taller' };
  let guard = 0;
  while (!(await dlg.getByRole('button', { name: 'Got it' }).isVisible()) && guard++ < 20) {
    await dlg.getByRole('button', { name: 'Next' }).click();
    await page.waitForTimeout(250);
    await assertLayout(page);
    const h = await dlg.getByRole('heading').innerText();
    if (shots[h]) await page.screenshot({ path: `docs/capturas/${shots[h]}.png` });
  }
  expect(guard).toBe(8); // 9 pasos sin proyecto
  await dlg.getByRole('button', { name: 'Got it' }).click();
  await expect(dlg).toBeHidden();
  await expect(page.locator('[data-tour="nav-library"]')).toBeVisible();

  // no vuelve a aparecer tras recargar (la escritura en IndexedDB es asíncrona)
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.locator('[data-tour="nav-library"]')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Guided tour' })).toBeHidden();
  expect(errors).toEqual([]);
});

test('Recorrido repetido desde Taller › Ayuda con proyecto abierto (15 pasos) y Escape lo omite', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.getByRole('button', { name: /Nuevo proyecto/ }).first().click();
  await page.getByLabel('Nombre del proyecto').fill('Tutorial');
  await page.getByRole('button', { name: 'Muñeco básico' }).click();
  await expect(page.getByRole('tab', { name: 'Piezas' })).toBeVisible();
  await page.getByRole('button', { name: 'Taller' }).click();
  await page.getByRole('button', { name: /Ayuda y tutoriales/ }).click();
  await page.getByRole('button', { name: 'Ver el recorrido guiado otra vez' }).click();
  const dlg = page.getByRole('dialog', { name: 'Recorrido guiado' });
  await expect(dlg).toBeVisible();
  let guard = 0;
  while (!(await dlg.getByRole('button', { name: 'Entendido' }).isVisible()) && guard++ < 30) {
    await dlg.getByRole('button', { name: 'Siguiente' }).click();
    await page.waitForTimeout(250);
    await assertLayout(page);
    const h = await dlg.getByRole('heading').innerText();
    if (h === 'Piezas') await page.screenshot({ path: 'docs/capturas/20-tutorial-piezas.png' });
    if (h === 'Tres formas de salida') await page.screenshot({ path: 'docs/capturas/21-tutorial-publicar-subtabs.png' });
  }
  expect(guard).toBe(14); // 15 pasos con proyecto
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
  // reabrir y cerrar con Escape en el primer paso
  await page.getByRole('button', { name: 'Taller' }).click();
  await page.getByRole('button', { name: /Ayuda y tutoriales/ }).click();
  await page.getByRole('button', { name: 'Ver el recorrido guiado otra vez' }).click();
  await expect(dlg).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
});
