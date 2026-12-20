/** 7.4 y 14.3: IndexedDB con Dexie, guardado por partes, diario, papelera e instantáneas. */
import Dexie, { type Table } from 'dexie';
import type { StitchDef } from '../core/catalog.ts';
import type { AuthorProfile, Pattern, PdfDesign, Piece, Yarn } from '../core/types.ts';
import type { KnownAuthor } from '../format/crostep.ts';

export interface ProjectRecord {
  id: string;
  title: string;
  author: string;
  status: string;
  category: string;
  updatedAt: string;
  tags: string[];
  favorite: boolean;
  /** Resumen para la tarjeta y la búsqueda. */
  pieces: number;
  rounds: number;
  pieceNames: string[];
  yarns: string[];
  paid: boolean;
  signed: boolean;
  sealed: boolean;
  checksum: string;
  data: Omit<Pattern, 'pieces'> & { pieceOrder: string[] };
}
export interface PieceRecord { projectId: string; id: string; piece: Piece }
export interface MediaRecord { id: string; projectId: string; hash: string; bytes: Uint8Array }
export interface SnapshotRecord { id: string; projectId: string; date: string; name: string; pattern: Pattern }
export interface TrashRecord { id: string; expires: string; record: ProjectRecord; pieces: PieceRecord[] }
export interface TemplateRecord { id: string; type: 'project' | 'pdf'; name: string; pattern?: Pattern; design?: PdfDesign }
export interface ProgressRecord {
  projectId: string;
  pieceId: string;
  index: number;
  stitches: number;
  seconds: number;
  updatedAt: string;
  /** La pieza se terminó de tejer (para felicitar una sola vez y saber cuándo acaba el proyecto). */
  done?: boolean;
}
export interface SaleRecord { id: string; date: string; channel: string; order: string; code: string; price: number; fee: number; version: string; title: string }

class CrostepDb extends Dexie {
  projects!: Table<ProjectRecord, string>;
  pieces!: Table<PieceRecord, [string, string]>;
  media!: Table<MediaRecord, string>;
  yarns!: Table<Yarn, string>;
  stitchdefs!: Table<StitchDef, string>;
  templates!: Table<TemplateRecord, string>;
  snapshots!: Table<SnapshotRecord, string>;
  trash!: Table<TrashRecord, string>;
  settings!: Table<{ key: string; value: unknown }, string>;
  authors!: Table<AuthorProfile, string>;
  trusted!: Table<KnownAuthor, string>;
  progress!: Table<ProgressRecord, [string, string]>;
  journal!: Table<{ projectId: string; at: string; pattern: Pattern }, string>;
  sales!: Table<SaleRecord, string>;
  secrets!: Table<{ key: string; iv?: Uint8Array; data?: Uint8Array; cryptoKey?: CryptoKey }, string>;

  constructor() {
    super('crostep');
    this.version(1).stores({
      projects: 'id, title, status, updatedAt, *tags',
      pieces: '[projectId+id], projectId',
      media: 'id, projectId, hash',
      yarns: 'id, brand, color',
      stitchdefs: 'id',
      templates: 'id, type',
      snapshots: 'id, projectId, date',
      trash: 'id, expires',
      settings: 'key',
      authors: 'id',
      trusted: 'id, publicKey',
      progress: '[projectId+pieceId], projectId',
      journal: 'projectId',
      sales: 'id, date',
      secrets: 'key',
    });
  }
}
export const db = new CrostepDb();
