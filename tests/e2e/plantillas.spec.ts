import { expect, test } from '@playwright/test';

test('vista previa del PDF en el editor, guardar en Mis plantillas y editarla desde ahí', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.getByText('Serpiente simple').first().click();
  await page.getByRole('button', { name: 'Publicar' }).click();
  await page.getByRole('button', { name: 'Editar páginas' }).click();
  const dlg = page.getByRole('dialog', { name: 'Editor de páginas' });
  await expect(dlg.getByRole('img', { name: /Vista previa, página 1/ })).toBeVisible();
  await expect(dlg.getByText('Osito de ejemplo')).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/vista-previa-pdf.png' });
  await dlg.getByLabel('Nombre de la plantilla').fill('Mi plantilla morada');
  await dlg.getByRole('button', { name: 'Guardar en Mis plantillas' }).click();
  await expect(page.getByText('Plantilla guardada en Mis plantillas')).toBeVisible();
  await dlg.getByRole('button', { name: 'Cerrar' }).click();

  await page.getByRole('button', { name: 'Taller' }).click();
  await page.getByRole('button', { name: /Mis plantillas/ }).click();
  await expect(page.getByText('Mi plantilla morada')).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/mis-plantillas.png' });
  await page.getByRole('button', { name: 'Editar plantilla' }).first().click();
  const ed = page.getByRole('dialog', { name: 'Editar plantilla' });
  await expect(ed.getByRole('img', { name: /Vista previa/ })).toBeVisible();
  await ed.getByLabel('Nombre de la plantilla').fill('Morada v2');
  await ed.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Morada v2')).toBeVisible();
  expect(errors).toEqual([]);
});
