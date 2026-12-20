/** Modelo de datos 3.0 (sección 7). Único modelo de verdad del que se deriva todo. */
export const SCHEMA_VERSION = 3;

export type Id = string;
export type Lang = 'es' | 'en' | 'pt' | 'fr';
export type Terminology = 'es-lat' | 'es-es' | 'us' | 'uk';
export const CATEGORIES = ['amigurumi', 'prenda', 'hogar', 'accesorio', 'juguete', 'otro'] as const;
export const STATUSES = ['borrador', 'pruebas', 'terminado', 'publicado'] as const;
export const WORK_TYPES = ['spiral', 'joined', 'rows', 'motif', 'tube', 'oval'] as const;
export const START_TYPES = ['magicRing', 'chainRing', 'foundationChain', 'chainless'] as const;
export const LOOPS = ['both', 'front', 'back'] as const;
export const PLACEMENTS_IN = ['next', 'same', 'ring', 'chainSpace', 'post'] as const;
export const ACTIONS = ['color', 'cut', 'mark', 'stuff', 'close', 'sew', 'embroider'] as const;
export const ROLES = ['principal', 'secundario', 'detalle', 'relleno'] as const;
export const FIBERS = ['algodon', 'acrilico', 'lana', 'chenille', 'mohair', 'cordon', 'metalico', 'jaspeado'] as const;
export const TOOL_KINDS = [
  'hook', 'safetyEye', 'button', 'stuffing', 'ribbon', 'adhesive',
  'felt', 'wire', 'marker', 'needle', 'bell', 'other',
] as const;
export const UNITS = ['pieza', 'cm', 'g', 'ml', 'par'] as const;
export const JOIN_TYPES = ['sew', 'crochet', 'glue', 'fit'] as const;
export const ACCESSORY_TYPES = [
  'safetyEye', 'button', 'nose', 'felt', 'ribbon', 'embroidery', 'fringe', 'bell', 'custom',
] as const;
export const NOTICE_TYPES = ['none', 'caution', 'tip', 'important'] as const;
export const LICENSE_TYPES = [
  'personal', 'personal-sell', 'cc-by', 'cc-by-nc', 'cc-by-sa', 'public-domain', 'custom',
] as const;
export const MEDIA_FORMATS = ['webp', 'jpeg', 'png'] as const;
export const COMMERCE_MODES = ['free', 'paid', 'donation'] as const;

export type WorkType = (typeof WORK_TYPES)[number];
export type StartType = (typeof START_TYPES)[number];
export type Loop = (typeof LOOPS)[number];
export type PlacementIn = (typeof PLACEMENTS_IN)[number];
export type ActionId = (typeof ACTIONS)[number];
export type Fiber = (typeof FIBERS)[number];
export type ToolKind = (typeof TOOL_KINDS)[number];
export type Unit = (typeof UNITS)[number];
export type JoinType = (typeof JOIN_TYPES)[number];
export type AccessoryType = (typeof ACCESSORY_TYPES)[number];
export type LicenseType = (typeof LICENSE_TYPES)[number];

export interface StitchInstruction {
  kind: 'stitch';
  stitchId: string;
  count: number;
  colorRef?: Id;
  placement: PlacementIn;
  loop: Loop;
}
export interface GroupInstruction {
  kind: 'group';
  repeat: number;
  items: Instruction[];
}
export interface ActionInstruction {
  kind: 'action';
  actionId: ActionId;
  colorRef?: Id;
  text?: string;
}
export type Instruction = StitchInstruction | GroupInstruction | ActionInstruction;

export interface Round {
  id: Id;
  number: number;
  numberEnd?: number;
  instructions: Instruction[];
  expectedCount?: number;
  note: string;
  turnChain: number;
  direction: 'rs' | 'ws';
}

export interface Anchor {
  id: Id;
  roundNumber: number;
  /** Ángulo alrededor de la pieza en grados [0, 360). */
  angle: number;
  /** Desplazamiento en mm a lo largo de la normal. */
  offset: number;
}

export interface Piece {
  id: Id;
  name: string;
  quantity: number;
  mirrored: boolean;
  workType: WorkType;
  startType: StartType;
  startColor: Id;
  rounds: Round[];
  anchors: Anchor[];
  notes: string;
  stuffing: { grams: number; when: string };
}

export interface Join {
  id: Id;
  childPiece: Id;
  childAnchor: Id;
  parentPiece: Id;
  parentAnchor: Id;
  joinType: JoinType;
  /** grados, -180..180 */
  rotation: number;
  tilt: number;
  /** porcentaje, 25..400 */
  scale: number;
  sewnStitches: number;
  order: number;
}

export interface Placement {
  id: Id;
  type: AccessoryType;
  pieceRef: Id;
  anchorRef: Id;
  /** Cantidad colocada en el mismo anclaje (p. ej. 2 ojos). */
  count: number;
  /** Separación en puntos entre copias. */
  separation: number;
  sizeMm: number;
  color: number;
  materialRef?: Id;
}

export interface Yarn {
  id: Id;
  brand: string;
  name: string;
  fiber: Fiber;
  weight: number;
  metersPerSkein: number;
  gramsPerSkein: number;
  colorName: string;
  color: number;
  lot: string;
  stock: number;
  location: string;
}

export interface PaletteEntry {
  id: Id;
  alias: string;
  colorName: string;
  color: number;
  role: (typeof ROLES)[number];
  /** Copia incrustada del hilo vinculado: el archivo es autocontenido. */
  brand: string;
  yarnName: string;
  fiber: Fiber;
  weight: number;
  metersPerSkein: number;
  yarnRef?: Id;
}

export interface Material {
  id: Id;
  kind: ToolKind;
  name: string;
  spec: string;
  quantity: number;
  unit: Unit;
  color?: number;
  purchaseHint: string;
}

export interface Camera {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface Step {
  id: Id;
  title: string;
  text: string;
  mediaRef?: Id;
  camera?: Camera;
  notice: (typeof NOTICE_TYPES)[number];
}

export interface MediaMeta {
  id: Id;
  type: 'image' | 'render';
  format: (typeof MEDIA_FORMATS)[number];
  width: number;
  height: number;
  bytes: number;
  alt: string;
  sha256: string;
}

export interface License {
  type: LicenseType;
  text: string;
  year: number;
  holder: string;
}

export interface AuthorProfile {
  id: Id;
  displayName: string;
  contact: string;
  website: string;
  bio: string;
  /** base64url de 32 bytes (Ed25519); vacío si aún no firma. */
  publicKey: string;
}

export interface Gauge {
  /** puntos bajos por 10 cm; 0 = sin declarar */
  stitches: number;
  /** vueltas por 10 cm */
  rounds: number;
  hookMm: number;
  sampleYarn: string;
  /** metros de hilo consumidos por 20 pb (calibración 6.7); 0 = sin calibrar */
  metersPer20: number;
}

export interface Commerce {
  mode: (typeof COMMERCE_MODES)[number];
  price: number;
  currency: string;
  listingTitle: string;
  listingText: string;
  listingTags: string[];
  donationUrl: string;
  listings: { store: string; externalId: string; status: string; publishedAt: string }[];
}

export const BLOCK_TYPES = [
  'cover', 'spec', 'palette', 'materials', 'abbreviations', 'pieces', 'chart', 'assembly',
  'steps', 'gallery', 'measures', 'tips', 'license', 'counter', 'shopping', 'text', 'image',
  'divider', 'pagebreak', 'qr', 'credits',
] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];
export interface PdfBlock {
  id: Id;
  type: BlockType;
  hidden: boolean;
  text: string;
  mediaRef?: Id;
  align: 'left' | 'center';
  size: 's' | 'm' | 'l';
  border: boolean;
}

export interface PdfDesign {
  template: string;
  pageSize: 'A4' | 'letter' | 'A5' | 'half-letter';
  margin: number;
  textScale: number;
  accent: number;
  header: string;
  footer: string;
  blocks: PdfBlock[];
}

export interface Pattern {
  id: Id;
  schemaVersion: typeof SCHEMA_VERSION;
  title: string;
  subtitle: string;
  description: string;
  category: (typeof CATEGORIES)[number];
  difficulty: number;
  status: (typeof STATUSES)[number];
  language: Lang;
  terminology: Terminology;
  author: AuthorProfile;
  license: License;
  gauge: Gauge;
  finishedSize: { heightMm: number; widthMm: number; depthMm: number };
  tags: string[];
  revision: number;
  /** Se marca cuando se importa un patrón ajeno (12.8). */
  adaptedFrom: string;
  createdAt: string;
  updatedAt: string;
  palette: PaletteEntry[];
  pieces: Piece[];
  materials: Material[];
  joins: Join[];
  placements: Placement[];
  steps: Step[];
  media: MediaMeta[];
  customStitches: import('./catalog.ts').StitchDef[];
  pdfDesign?: PdfDesign;
  commerce?: Commerce;
}
