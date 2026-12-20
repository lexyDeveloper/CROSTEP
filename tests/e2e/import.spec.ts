import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const FILE = 'public/ejemplos/serpiente-simple.crostep';

test('importar un .crostep firmado, bloquear al autor por error y poder desbloquearlo', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();

  const open = async () => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Importar/ }).first().click()]);
    await chooser.setFiles({ name: 'Serpiente_simple.crostep', mimeType: 'application/octet-stream', buffer: readFileSync(FILE) });
  };

  await open();
  const dlg = page.getByRole('dialog');
  await expect(dlg.getByText('Serpiente simple')).toBeVisible();
  await expect(dlg.getByText(/Alexis \(LEXYCROCHET\)/)).toBeVisible();
  await expect(dlg.getByText(/Firma válida/)).toBeVisible();

  // un toque de más no bloquea: pide confirmación
  await dlg.getByRole('button', { name: 'Bloquear autor' }).click();
  await expect(dlg.getByRole('button', { name: 'Sí, bloquear' })).toBeVisible();
  await dlg.getByRole('button', { name: 'Cancelar' }).first().click();
  await expect(dlg.getByRole('button', { name: 'Bloquear autor' })).toBeVisible();

  // aun así, se bloquea a propósito → no se puede importar, pero sí desbloquear en el mismo lugar
  await dlg.getByRole('button', { name: 'Bloquear autor' }).click();
  await dlg.getByRole('button', { name: 'Sí, bloquear' }).click();
  await expect(dlg.getByText('Autor bloqueado').first()).toBeVisible();
  await expect(dlg.getByRole('button', { name: 'Importar', exact: true })).toBeDisabled();
  await dlg.getByRole('button', { name: 'Desbloquear autor' }).click();
  await expect(dlg.getByRole('button', { name: 'Importar', exact: true })).toBeEnabled();
  await page.screenshot({ path: 'docs/capturas/recorrido/importar-autor-desbloqueado.png' });
  await dlg.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByText('Serpiente simple').first()).toBeVisible();

  // gestión desde Taller › Seguridad: bloquear y desbloquear sin reimportar
  await page.getByRole('button', { name: 'Taller' }).click();
  await page.getByRole('button', { name: /Seguridad/ }).click();
  await page.getByRole('button', { name: 'Bloquear autor' }).first().click();
  await expect(page.getByText('Bloqueado', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Desbloquear autor' }).first().click();
  await expect(page.getByText('Bloqueado', { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});
