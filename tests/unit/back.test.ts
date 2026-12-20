import { describe, expect, it } from 'vitest';
import { decideBack, handleBack, hasBack, pushBack } from '../../src/services/back.ts';

describe('botón atrás', () => {
  it('cierra primero lo último que se abrió y luego lo anterior', () => {
    const log: string[] = [];
    const a = pushBack(() => log.push('hoja'));
    const b = pushBack(() => log.push('felicitación'));
    expect(handleBack()).toBe(true);
    b();
    expect(handleBack()).toBe(true);
    a();
    expect(log).toEqual(['felicitación', 'hoja']);
    expect(hasBack()).toBe(false);
    expect(handleBack()).toBe(false);
  });
  it('retirar un cierre que ya no existe no rompe nada', () => {
    const off = pushBack(() => undefined);
    off(); off();
    expect(hasBack()).toBe(false);
  });
  it('sin nada abierto: vuelve a la biblioteca; en ella pide confirmar y a la segunda sale', () => {
    expect(decideBack({ hasOverlay: true, onHome: false, armed: false })).toBe('closed');
    expect(decideBack({ hasOverlay: false, onHome: false, armed: false })).toBe('home');
    expect(decideBack({ hasOverlay: false, onHome: true, armed: false })).toBe('arm');
    expect(decideBack({ hasOverlay: false, onHome: true, armed: true })).toBe('exit');
  });
});
