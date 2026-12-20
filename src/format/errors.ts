/** Códigos de error sin rutas ni detalles internos (9.3.8); la interfaz los traduce. */
export type FormatCode =
  | 'tooLarge' | 'notCrostep' | 'version' | 'flags' | 'header' | 'suite' | 'kdfRange' | 'password'
  | 'passwordRequired' | 'truncated' | 'tampered' | 'bomb' | 'manifest' | 'schema' | 'semantic'
  | 'media' | 'signature' | 'extension' | 'limit' | 'empty' | 'legacy' | 'forbiddenKey' | 'timeout';

export class FormatError extends Error {
  constructor(public readonly code: FormatCode, public readonly detail = '') {
    super(code);
  }
}
export const fail = (code: FormatCode, detail = ''): never => {
  throw new FormatError(code, detail);
};
