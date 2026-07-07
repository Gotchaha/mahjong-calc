import type { Tile, TileKind, Wind } from './types';

export const EAST = 27;
export const SOUTH = 28;
export const WEST = 29;
export const NORTH = 30;
export const HAKU = 31;
export const HATSU = 32;
export const CHUN = 33;

export type SuitChar = 'm' | 'p' | 's' | 'z';

const SUIT_OFFSET: Record<SuitChar, number> = { m: 0, p: 9, s: 18, z: 27 };

export function suitOf(kind: TileKind): SuitChar {
  if (kind < 9) return 'm';
  if (kind < 18) return 'p';
  if (kind < 27) return 's';
  return 'z';
}

/** 1-9 for numbered suits, 1-7 for honors (E S W N haku hatsu chun). */
export function numberOf(kind: TileKind): number {
  return kind < 27 ? (kind % 9) + 1 : kind - 26;
}

export function isHonor(kind: TileKind): boolean {
  return kind >= 27;
}

export function isTerminal(kind: TileKind): boolean {
  return kind < 27 && (kind % 9 === 0 || kind % 9 === 8);
}

export function isTerminalOrHonor(kind: TileKind): boolean {
  return isHonor(kind) || isTerminal(kind);
}

export function isDragon(kind: TileKind): boolean {
  return kind >= HAKU;
}

export function isWindTile(kind: TileKind): boolean {
  return kind >= EAST && kind <= NORTH;
}

export function windTileKind(wind: Wind): TileKind {
  return EAST + wind;
}

export function tile(kind: TileKind, red = false): Tile {
  return { kind, red };
}

export function isFive(kind: TileKind): boolean {
  return kind < 27 && kind % 9 === 4;
}

/** The tile a dora indicator points at. */
export function nextDoraKind(indicator: TileKind): TileKind {
  if (indicator < 27) {
    const base = Math.floor(indicator / 9) * 9;
    return base + ((indicator - base + 1) % 9);
  }
  if (indicator <= NORTH) return EAST + ((indicator - EAST + 1) % 4);
  return HAKU + ((indicator - HAKU + 1) % 3);
}

/** Counts of each of the 34 tile kinds. */
export function countKinds(tiles: readonly Tile[]): number[] {
  const counts = new Array<number>(34).fill(0);
  for (const t of tiles) counts[t.kind]++;
  return counts;
}

export function compareTiles(a: Tile, b: Tile): number {
  // Red five sorts before the plain five so notation round-trips ("055p").
  return a.kind - b.kind || Number(b.red) - Number(a.red);
}

/**
 * Parse text notation like "123m406p7z" into tiles.
 * Digits are grouped before their suit letter; '0' means the red five
 * (numbered suits only); honors are 1-7 z (E S W N haku hatsu chun).
 */
export function parseTiles(notation: string): Tile[] {
  const tiles: Tile[] = [];
  let digits = '';
  for (const ch of notation) {
    if (ch >= '0' && ch <= '9') {
      digits += ch;
    } else if (ch === 'm' || ch === 'p' || ch === 's' || ch === 'z') {
      if (digits === '') throw new Error(`No digits before suit '${ch}' in "${notation}"`);
      for (const d of digits) {
        const n = Number(d);
        if (ch === 'z') {
          if (n < 1 || n > 7) throw new Error(`Invalid honor '${d}z' in "${notation}"`);
          tiles.push(tile(SUIT_OFFSET.z + n - 1));
        } else if (n === 0) {
          tiles.push(tile(SUIT_OFFSET[ch] + 4, true));
        } else {
          tiles.push(tile(SUIT_OFFSET[ch] + n - 1));
        }
      }
      digits = '';
    } else if (ch !== ' ') {
      throw new Error(`Unexpected character '${ch}' in "${notation}"`);
    }
  }
  if (digits !== '') throw new Error(`Trailing digits without suit in "${notation}"`);
  return tiles;
}

/** Parse a notation that must contain exactly one tile. */
export function parseTile(notation: string): Tile {
  const tiles = parseTiles(notation);
  if (tiles.length !== 1) throw new Error(`Expected exactly one tile in "${notation}"`);
  return tiles[0];
}

export function formatTile(t: Tile): string {
  const n = t.red ? 0 : numberOf(t.kind);
  return `${n}${suitOf(t.kind)}`;
}

export function formatTiles(tiles: readonly Tile[]): string {
  const bySuit: Record<SuitChar, string[]> = { m: [], p: [], s: [], z: [] };
  const sorted = [...tiles].sort(compareTiles);
  for (const t of sorted) bySuit[suitOf(t.kind)].push(t.red ? '0' : String(numberOf(t.kind)));
  return (['m', 'p', 's', 'z'] as const)
    .filter((s) => bySuit[s].length > 0)
    .map((s) => bySuit[s].join('') + s)
    .join('');
}
