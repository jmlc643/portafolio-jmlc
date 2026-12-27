export type Piece = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn';

export interface PieceInfo {
  type: Piece;
  isWhite: boolean;
  label: string;
}

const LABELS: Record<Piece, string> = {
  king: 'Rey',
  queen: 'Dama',
  rook: 'Torre',
  bishop: 'Alfil',
  knight: 'Caballo',
  pawn: 'Peón',
};

const BACK_RANK: Piece[] = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];

export function pieceFromSquare(square: string): PieceInfo {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  const type: Piece = rank === 1 || rank === 8 ? BACK_RANK[file]! : 'pawn';
  return { type, isWhite: rank <= 2, label: LABELS[type] };
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function formatMonth(value: string): string {
  const [year, month] = value.split('-');
  return `${MONTHS[Number(month) - 1]} ${year}`;
}

export const PROJECT_STATUS = {
  production: { label: 'En producción', move: 'Partida en juego' },
  development: { label: 'En desarrollo', move: 'Apertura' },
  completed: { label: 'Terminado', move: 'Partida ganada' },
  archived: { label: 'Archivado', move: 'Tablas' },
} as const;
