/** Worker de formato: cifra, descifra, valida y migra sin bloquear la interfaz (3.5, ADR07). */
import { peek } from '../format/container.ts';
import * as F from '../format/crostep.ts';
import { importLegacyJson } from '../format/legacy.ts';
import { serve } from './rpc.ts';

const api = {
  peek,
  exportProject: F.exportProject,
  importProject: F.importProject,
  exportTemplate: F.exportTemplate,
  importTemplate: F.importTemplate,
  exportLibrary: F.exportLibrary,
  importLibrary: F.importLibrary,
  exportIdentity: F.exportIdentity,
  importIdentity: F.importIdentity,
  importLegacy: importLegacyJson,
};
export type FormatApi = typeof api;
serve(api as never);
