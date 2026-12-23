import { expect, test } from '@playwright/test';

test('felicitación: legible en tema oscuro, no se cierra por un toque accidental y deja ver el progreso', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Omitir' }).click();

  // Biblioteca: tarjeta de nivel visible sin entrar a Ajustes.
  await expect(page.locator('.progress-card')).toContainText('Nivel 1 · Ovillo nuevo');

  await page.getByRole('button', { name: 'Taller' }).click();
  await page.getByRole('button', { name: /Ajustes/ }).click();
  await page.getByRole('button', { name: '¡Pieza terminada!' }).click();
  const dlg = page.getByRole('dialog', { name: '¡Pieza terminada!' });
  await expect(dlg).toBeVisible();
  await expect(dlg.getByText('+50 XP')).toBeVisible();

  // Contraste: el texto del panel no puede ser casi negro sobre fondo oscuro.
  const ratio = await dlg.locator('.panel').evaluate((el) => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
    };
    const cs = getComputedStyle(el);
    const a = lum(parse(cs.color)), b = lum(parse(cs.backgroundColor));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(ratio).toBeGreaterThan(4.5);
  await page.screenshot({ path: 'docs/capturas/recorrido/felicitacion-pieza.png' });

  // Un toque inmediato no la cierra (protección contra toques accidentales).
  const seguir = dlg.getByRole('button', { name: '¡Seguir tejiendo!' });
  await expect(seguir).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dlg).toBeVisible();
  await page.waitForTimeout(1300);
  await expect(seguir).toBeEnabled();
  await page.waitForTimeout(6500); // antes se cerraba sola a los 5,5 s
  await expect(dlg).toBeVisible();
  await seguir.click();
  await expect(dlg).toHaveCount(0);

  // Progreso desde la Biblioteca.
  await page.getByRole('button', { name: 'Cerrar' }).first().click();
  await page.getByRole('button', { name: 'Biblioteca' }).click();
  await page.locator('.progress-card').click();
  await expect(page.getByText('¿Cómo se ganan XP?')).toBeVisible();
  await expect(page.getByText(/50 XP en total/)).toBeVisible();
  await page.screenshot({ path: 'docs/capturas/recorrido/progreso.png' });
  expect(errors).toEqual([]);
});
