import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/** 17.x: sin infracciones graves de accesibilidad en las pantallas principales. */
async function audit(page: import('@playwright/test').Page, name: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const bad = r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  expect(bad, name).toEqual([]);
}

test('axe: bienvenida, biblioteca, diseño, publicar y taller', async ({ page }) => {
  await page.goto('/');
  await audit(page, 'bienvenida');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await audit(page, 'biblioteca');
  for (const tab of ['workshop', 'library']) {
    await page.locator(`[data-tour="nav-${tab}"]`).click();
    await audit(page, tab);
  }
});

test('axe: con proyecto abierto (piezas, ajustes, 3D, publicar)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.getByRole('button', { name: /Nuevo proyecto/ }).first().click();
  await page.getByLabel('Nombre del proyecto').fill('Prueba accesible');
  await page.getByRole('button', { name: 'Muñeco básico' }).click();
  await expect(page.getByRole('tab', { name: 'Piezas' })).toBeVisible();
  const ids = await page.locator('[data-tour^="sub-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-tour')!));
  expect(ids.length).toBeGreaterThan(3);
  for (const id of ids) {
    await page.locator(`[data-tour="${id}"]`).click();
    await audit(page, `diseño › ${id}`);
  }
  await page.locator('[data-tour="nav-publish"]').click();
  await audit(page, 'publicar');
  const subs = page.locator('[data-tour="pub-sub"] [role="tab"], [data-tour="pub-sub"] button');
  for (let i = 0, n = await subs.count(); i < n; i++) {
    await subs.nth(i).click();
    await audit(page, `publicar › ${i}`);
  }
});
