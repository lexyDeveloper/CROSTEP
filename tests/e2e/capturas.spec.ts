/** Recorrido de capturas de TODAS las secciones con un ejemplo básico (no es una prueba de regresión: documenta la interfaz). */
import { expect, test, type Page } from '@playwright/test';
import { dismissCelebration } from './helpers.ts';

const DIR = 'docs/capturas/recorrido';
let n = 0;
let last = '';
const shot = async (page: Page, name: string) => {
  last = name;
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${DIR}/${String(++n).padStart(2, '0')}-${name}.png` });
};

test('capturas de todas las secciones', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(`[tras ${last}] ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`[tras ${last}] ${String(e)}`));
  await page.goto('/');
  await shot(page, 'idioma');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await shot(page, 'tutorial');
  await page.getByRole('button', { name: 'Omitir' }).click();
  await shot(page, 'biblioteca-vacia');

  // Proyecto de ejemplo: muñeco básico
  await page.getByRole('button', { name: /Nuevo proyecto/ }).first().click();
  await shot(page, 'nuevo-proyecto');
  await page.getByLabel('Nombre del proyecto').fill('Osito de ejemplo');
  await page.getByRole('button', { name: 'Muñeco básico' }).click();
  await expect(page.getByRole('tab', { name: 'Piezas' })).toBeVisible();

  // Diseñar: datos, piezas, materiales, armado, pasos
  await page.locator('[data-tour="sub-data"]').click();
  await page.getByLabel('Subtítulo').fill('Amigurumi para principiantes');
  await page.getByLabel('Descripción').fill('Osito sencillo tejido en espiral con puntos bajos, aumentos y disminuciones.');
  await shot(page, 'disenar-datos');
  await page.locator('[data-tour="sub-pieces"]').click();
  await shot(page, 'disenar-piezas');
  const firstRound = page.locator('.rounds [role="button"]').first();
  await firstRound.click();
  await shot(page, 'piezas-editar-vuelta');
  for (const [label, file] of [['Modo texto', 'texto'], ['Símbolos', 'simbolos'], ['Figuras', 'figuras']] as const) {
    await page.getByRole('button', { name: label, exact: true }).click();
    await shot(page, `piezas-${file}`);
    await page.getByRole('button', { name: /^(Cerrar|Listo)/ }).first().click();
  }
  await page.locator('[data-tour="sub-materials"]').click();
  await shot(page, 'disenar-materiales');
  await page.locator('[data-tour="sub-assembly"]').click();
  await shot(page, 'disenar-armado');
  await page.locator('[data-tour="sub-steps"]').click();
  await shot(page, 'disenar-pasos');

  // Vista 3D
  await page.locator('[data-tour="nav-view3d"]').click();
  await page.waitForTimeout(1500);
  await shot(page, 'vista-3d');

  // Publicar
  await page.locator('[data-tour="nav-publish"]').click();
  await shot(page, 'publicar-pdf');
  const dl = page.waitForEvent('download', { timeout: 60_000 });
  await page.getByRole('button', { name: 'Generar PDF' }).click();
  await (await dl).saveAs('docs/capturas/recorrido/ejemplo-osito.pdf');
  await shot(page, 'publicar-pdf-generado');
  await page.waitForTimeout(1500);
  await shot(page, 'publicar-felicitacion');
  await dismissCelebration(page); // la felicitación ya no se cierra sola
  await page.getByRole('button', { name: 'Editar páginas' }).click();
  await shot(page, 'publicar-editor-paginas');
  await page.getByRole('button', { name: /Cerrar|Listo/ }).first().click();
  const subs = page.locator('[data-tour="pub-sub"] [role="tab"]');
  await subs.nth(1).click();
  await shot(page, 'publicar-archivo');
  await subs.nth(2).click();
  await shot(page, 'publicar-venta');

  // Taller: cada herramienta
  await page.locator('[data-tour="nav-workshop"]').click();
  await shot(page, 'taller-menu');
  const items = page.locator('[data-tour="workshop-list"] > button');
  const names = ['tejiendo', 'contadores', 'calculadoras', 'inventario', 'muestras', 'catalogo', 'plantillas', 'verificador', 'cuenta', 'seguridad', 'ajustes', 'ayuda', 'acerca'];
  for (let i = 0; i < (await items.count()); i++) {
    await items.nth(i).click();
    await page.waitForTimeout(500);
    if (i === 0) for (let k = 0; k < 4; k++) await page.getByRole('button', { name: 'Un punto más' }).click();
    await shot(page, `taller-${names[i] ?? i}`);
    const close = page.getByRole('button', { name: /^(Cerrar|Salir)/ }).first();
    if (await close.count()) await close.click();
    else await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }

  // Biblioteca con el proyecto y selector
  await page.locator('[data-tour="nav-library"]').click();
  await shot(page, 'biblioteca-con-proyecto');
  await page.locator('[data-tour="title"]').click();
  await shot(page, 'selector-proyectos');

  // Segundo ejemplo básico: una pelota escrita en Modo texto
  await page.getByRole('button', { name: 'Ir a la biblioteca' }).click();
  await page.getByRole('button', { name: /Nuevo proyecto/ }).first().click();
  await page.getByLabel('Nombre del proyecto').fill('Pelota básica');
  await page.getByRole('button', { name: 'Desde cero' }).click();
  await expect(page.getByRole('tab', { name: 'Piezas' })).toBeVisible();
  await page.locator('[data-tour="sub-pieces"]').click();
  await shot(page, 'ejemplo-pelota-sin-piezas');
  await page.getByRole('button', { name: 'Añadir pieza' }).click();
  await shot(page, 'ejemplo-pelota-pieza-nueva');
  await page.getByRole('button', { name: 'Modo texto', exact: true }).click();
  await page.locator('textarea').last().fill('6 pb en anillo mágico\n6 aum\n(1 pb, 1 aum) x6\n(2 pb, 1 aum) x6\n24 pb\n24 pb\n(2 pb, 1 dism) x6\n(1 pb, 1 dism) x6\n6 dism, cerrar');
  await shot(page, 'ejemplo-pelota-modo-texto');
  await page.getByRole('button', { name: /^Añadir \d+ vueltas?/ }).click();
  await page.waitForTimeout(400);
  await shot(page, 'ejemplo-pelota-vueltas-agregadas');
  await page.locator('[data-tour="nav-view3d"]').click();
  await page.waitForTimeout(1500);
  await shot(page, 'ejemplo-pelota-3d');
  expect(errors).toEqual([]);
});
