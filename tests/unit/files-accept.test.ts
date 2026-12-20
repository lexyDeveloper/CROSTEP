import { describe, expect, it } from 'vitest';
import { acceptFor } from '../../src/adapters/files.ts';

describe('selector de archivos', () => {
  it('en Android no filtra por extensiones propias (aparecerían en gris)', () => {
    expect(acceptFor('.crostep,.json,application/octet-stream', true)).toBe('');
    expect(acceptFor('.crostpl', true)).toBe('');
  });
  it('en Android conserva los tipos MIME normales (imágenes)', () => {
    expect(acceptFor('image/png,image/jpeg,image/webp', true)).toBe('image/png,image/jpeg,image/webp');
  });
  it('en la web conserva el filtro completo', () => {
    expect(acceptFor('.crostep,.json', false)).toBe('.crostep,.json');
  });
});
