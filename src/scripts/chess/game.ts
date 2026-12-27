export type PieceCode = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';

export interface PlyDefinition {
  readonly san: string;
  readonly moves: readonly string[];
  readonly comment?: string;
  readonly drama?: number;
  readonly focusSquare?: string;
}

export interface PieceStep {
  readonly x: number;
  readonly y: number;
  readonly alive: boolean;
}

export interface PieceRecord {
  readonly id: string;
  readonly code: PieceCode;
  readonly isWhite: boolean;
  readonly startSquare: string;
  readonly history: PieceStep[];
}

/**
 * Paul Morphy vs. Duke Karl of Brunswick & Count Isouard (Paris Opera House, 1858).
 * 33 plies ending in 17. Td8#.
 */
export const OPERA_GAME: readonly PlyDefinition[] = [
  { san: 'e4', moves: ['e2e4'], comment: 'Abren las blancas' },
  { san: 'e5', moves: ['e7e5'] },
  { san: 'Cf3', moves: ['g1f3'] },
  { san: 'd6', moves: ['d7d6'], comment: 'Defensa Philidor' },
  { san: 'd4', moves: ['d2d4'] },
  { san: 'Ag4', moves: ['c8g4'] },
  { san: 'dxe5', moves: ['d4e5'] },
  { san: 'Axf3', moves: ['g4f3'] },
  { san: 'Dxf3', moves: ['d1f3'] },
  { san: 'dxe5', moves: ['d6e5'] },
  { san: 'Ac4', moves: ['f1c4'], comment: 'Amenaza mate en f7' },
  { san: 'Cf6', moves: ['g8f6'] },
  { san: 'Db3', moves: ['f3b3'], comment: 'Doble ataque a f7 y b7' },
  { san: 'De7', moves: ['d8e7'] },
  { san: 'Cc3', moves: ['b1c3'] },
  { san: 'c6', moves: ['c7c6'] },
  { san: 'Ag5', moves: ['c1g5'], comment: 'Desarrollo completo' },
  { san: 'b5', moves: ['b7b5'] },
  {
    san: 'Cxb5!',
    moves: ['c3b5'],
    comment: 'Sacrificio de caballo para abrir líneas',
    drama: 0.75,
    focusSquare: 'b5',
  },
  { san: 'cxb5', moves: ['c6b5'] },
  { san: 'Axb5+', moves: ['c4b5'], drama: 0.55, focusSquare: 'b5' },
  { san: 'Cbd7', moves: ['b8d7'] },
  {
    san: '0-0-0',
    moves: ['e1c1', 'a1d1'],
    comment: 'Enroque largo con clavada en d7',
    drama: 0.65,
    focusSquare: 'd1',
  },
  { san: 'Td8', moves: ['a8d8'] },
  {
    san: 'Txd7!',
    moves: ['d1d7'],
    comment: 'Sacrificio de calidad',
    drama: 0.8,
    focusSquare: 'd7',
  },
  { san: 'Txd7', moves: ['d8d7'] },
  { san: 'Td1', moves: ['h1d1'], comment: 'Todas las piezas blancas atacan' },
  { san: 'De6', moves: ['e7e6'] },
  { san: 'Axd7+', moves: ['b5d7'], drama: 0.7, focusSquare: 'd7' },
  { san: 'Cxd7', moves: ['f6d7'] },
  {
    san: 'Db8+!!',
    moves: ['b3b8'],
    comment: 'El sacrificio inmortal de dama',
    drama: 1,
    focusSquare: 'b8',
  },
  { san: 'Cxb8', moves: ['d7b8'], drama: 0.9, focusSquare: 'b8' },
  {
    san: 'Td8#',
    moves: ['d1d8'],
    comment: 'Jaque mate de la Ópera',
    drama: 1,
    focusSquare: 'd8',
  },
];

export function parseSquare(square: string): [number, number] {
  return [square.charCodeAt(0) - 97, Number(square[1]) - 1];
}

export function formatSquare(file: number, rank: number): string {
  return `${String.fromCharCode(97 + file)}${rank + 1}`;
}

export function boardToWorld(file: number, rank: number): [number, number] {
  return [file - 3.5, 3.5 - rank];
}

const BACK_RANK_CODES: readonly PieceCode[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];

export function createOperaGamePieces(): PieceRecord[] {
  const pieces: PieceRecord[] = [];

  BACK_RANK_CODES.forEach((code, file) => {
    const pushPiece = (pieceCode: PieceCode, isWhite: boolean, rank: number) => {
      const startSquare = formatSquare(file, rank);
      pieces.push({
        id: `${isWhite ? 'w' : 'b'}-${pieceCode}-${startSquare}`,
        code: pieceCode,
        isWhite,
        startSquare,
        history: [{ x: file, y: rank, alive: true }],
      });
    };

    pushPiece(code, true, 0);
    pushPiece('P', true, 1);
    pushPiece('P', false, 6);
    pushPiece(code, false, 7);
  });

  OPERA_GAME.forEach((ply, plyIndex) => {
    for (const piece of pieces) {
      const prev = piece.history[plyIndex]!;
      piece.history.push({ ...prev });
    }

    const nextIndex = plyIndex + 1;
    const findAt = (file: number, rank: number) =>
      pieces.find((p) => {
        const state = p.history[nextIndex]!;
        return state.alive && state.x === file && state.y === rank;
      });

    for (const rawMove of ply.moves) {
      const [fromFile, fromRank] = parseSquare(rawMove.slice(0, 2));
      const [toFile, toRank] = parseSquare(rawMove.slice(2, 4));
      const mover = findAt(fromFile, fromRank);
      const captured = findAt(toFile, toRank);

      if (captured) {
        pieceSet(captured.history, nextIndex, {
          ...captured.history[nextIndex]!,
          alive: false,
        });
      }
      if (mover) {
        pieceSet(mover.history, nextIndex, {
          x: toFile,
          y: toRank,
          alive: true,
        });
      }
    }
  });

  return pieces;
}

function pieceSet(history: PieceStep[], index: number, step: PieceStep): void {
  history[index] = step;
}

export function formatPlyLabel(plyCursor: number): { moveText: string; comment: string } {
  const index = Math.ceil(plyCursor - 0.05);
  if (index < 1) {
    return {
      moveText: 'Posición inicial',
      comment: 'París, 1858 · Blancas: Paul Morphy',
    };
  }
  const clamped = Math.min(index, OPERA_GAME.length);
  const ply = OPERA_GAME[clamped - 1]!;
  const moveNumber = Math.ceil(clamped / 2);
  const separator = clamped % 2 === 1 ? '. ' : '… ';
  return {
    moveText: `${moveNumber}${separator}${ply.san}`,
    comment: ply.comment ?? (clamped % 2 === 1 ? 'Juegan las blancas' : 'Responden las negras'),
  };
}
