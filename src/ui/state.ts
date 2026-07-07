import type { Meld, RuleConfig, Tile, WinContext, Wind } from '../engine';
import { DEFAULT_RULES } from '../engine';
import { compareTiles, isHonor, suitOf } from '../engine/tiles';

export type InputMode = 'hand' | 'chi' | 'pon' | 'minkan' | 'ankan' | 'win' | 'dora' | 'ura';

/** Scalar game context; dora/ura indicator tiles live in AppState. */
export interface GameCtx {
  winType: 'tsumo' | 'ron';
  roundWind: Wind;
  seatWind: Wind;
  riichi: 'none' | 'riichi' | 'double';
  ippatsu: boolean;
  honba: number;
  sticks: number;
  rinshan: boolean;
  chankan: boolean;
  lastTile: boolean;
  tenhou: boolean;
  chihou: boolean;
}

export interface AppState {
  concealed: Tile[];
  melds: Meld[];
  winning: Tile | null;
  dora: Tile[];
  ura: Tile[];
  /** Tiles tapped so far while building a chi. */
  chiPending: Tile[];
  mode: InputMode;
  ctx: GameCtx;
  rules: RuleConfig;
}

const RULES_KEY = 'mahjong-calc.rules';

function loadRules(): RuleConfig {
  try {
    const saved = localStorage.getItem(RULES_KEY);
    if (saved) return { ...DEFAULT_RULES, ...JSON.parse(saved) };
  } catch {
    // fall through to defaults
  }
  return DEFAULT_RULES;
}

export function initialState(): AppState {
  return {
    concealed: [],
    melds: [],
    winning: null,
    dora: [],
    ura: [],
    chiPending: [],
    mode: 'hand',
    ctx: {
      winType: 'ron',
      roundWind: 0,
      seatWind: 0,
      riichi: 'none',
      ippatsu: false,
      honba: 0,
      sticks: 0,
      rinshan: false,
      chankan: false,
      lastTile: false,
      tenhou: false,
      chihou: false,
    },
    rules: loadRules(),
  };
}

export type Action =
  | { type: 'tapPalette'; tile: Tile }
  | { type: 'removeConcealed'; index: number }
  | { type: 'removeMeld'; index: number }
  | { type: 'clearWinning' }
  | { type: 'removeDora'; index: number }
  | { type: 'removeUra'; index: number }
  | { type: 'cancelChi' }
  | { type: 'setMode'; mode: InputMode }
  | { type: 'patchCtx'; patch: Partial<GameCtx> }
  | { type: 'patchRules'; patch: Partial<RuleConfig> }
  | { type: 'clearAll' };

/** All tiles currently placed anywhere (hand, melds, winning, indicators, pending chi). */
export function allPlacedTiles(state: AppState): Tile[] {
  return [
    ...state.concealed,
    ...state.melds.flatMap((m) => m.tiles),
    ...(state.winning ? [state.winning] : []),
    ...state.dora,
    ...state.ura,
    ...state.chiPending,
  ];
}

export function handCapacity(state: AppState): number {
  return 13 - 3 * state.melds.length;
}

export function isMenzen(state: AppState): boolean {
  return state.melds.every((m) => m.type === 'ankan');
}

export function hasKan(state: AppState): boolean {
  return state.melds.some((m) => m.type === 'minkan' || m.type === 'ankan');
}

function kindCount(tiles: Tile[], kind: number): number {
  return tiles.filter((t) => t.kind === kind).length;
}

function redUsed(tiles: Tile[], suit: string): boolean {
  return tiles.some((t) => t.red && suitOf(t.kind) === suit);
}

/** Would this chi selection still be extendable to a valid run? */
function chiCompatible(pending: Tile[], tile: Tile): boolean {
  if (isHonor(tile.kind)) return false;
  const kinds = [...pending.map((t) => t.kind), tile.kind];
  if (new Set(kinds).size !== kinds.length) return false;
  if (new Set(kinds.map((k) => suitOf(k))).size !== 1) return false;
  return Math.max(...kinds) - Math.min(...kinds) <= 2;
}

/** Whether tapping this palette tile is currently allowed. */
export function canTap(state: AppState, tile: Tile): boolean {
  const placed = allPlacedTiles(state);
  const copies = 4 - kindCount(placed, tile.kind);
  if (copies <= 0) return false;
  if (tile.red && redUsed(placed, suitOf(tile.kind))) return false;
  switch (state.mode) {
    case 'hand':
      return state.concealed.length < handCapacity(state);
    case 'chi':
      return (
        state.melds.length < 4 &&
        state.concealed.length <= handCapacity(state) - 3 &&
        chiCompatible(state.chiPending, tile)
      );
    case 'pon':
      return (
        state.melds.length < 4 && state.concealed.length <= handCapacity(state) - 3 && copies >= 3
      );
    case 'minkan':
    case 'ankan':
      return (
        state.melds.length < 4 &&
        state.concealed.length <= handCapacity(state) - 3 &&
        kindCount(placed, tile.kind) === 0
      );
    case 'win':
      return true; // replaces any existing winning tile
    case 'dora':
      return state.dora.length < 5;
    case 'ura':
      return state.ura.length < 5;
  }
}

function sortTiles(tiles: Tile[]): Tile[] {
  return [...tiles].sort(compareTiles);
}

/** Build the meld tiles for a one-tap pon/kan. Tapping the red five includes it. */
function stampMeld(tile: Tile, size: 3 | 4): Tile[] {
  const tiles: Tile[] = [{ ...tile }];
  while (tiles.length < size) tiles.push({ kind: tile.kind, red: false });
  return tiles;
}

function tapPalette(state: AppState, tile: Tile): AppState {
  if (!canTap(state, tile)) return state;
  switch (state.mode) {
    case 'hand':
      return { ...state, concealed: sortTiles([...state.concealed, tile]) };
    case 'chi': {
      const pending = sortTiles([...state.chiPending, tile]);
      if (pending.length < 3) return { ...state, chiPending: pending };
      return {
        ...state,
        chiPending: [],
        melds: [...state.melds, { type: 'chi', tiles: pending }],
        mode: 'hand',
      };
    }
    case 'pon':
      return {
        ...state,
        melds: [...state.melds, { type: 'pon', tiles: stampMeld(tile, 3) }],
        mode: 'hand',
      };
    case 'minkan':
    case 'ankan': {
      // A kan uses all four copies, so the red five is included automatically
      // when the red button is tapped, or left out when the plain one is.
      const type = state.mode;
      return {
        ...state,
        melds: [...state.melds, { type, tiles: stampMeld(tile, 4) }],
        mode: 'hand',
      };
    }
    case 'win':
      return { ...state, winning: tile, mode: 'hand' };
    case 'dora':
      return { ...state, dora: [...state.dora, tile] };
    case 'ura':
      return { ...state, ura: [...state.ura, tile] };
  }
}

/** Clear context flags that no longer make sense after an edit. */
function normalize(state: AppState): AppState {
  const ctx = { ...state.ctx };
  if (!isMenzen(state)) ctx.riichi = 'none';
  if (ctx.riichi === 'none') ctx.ippatsu = false;
  if (ctx.winType === 'ron') {
    ctx.rinshan = false;
    ctx.tenhou = false;
    ctx.chihou = false;
  } else {
    ctx.chankan = false;
  }
  if (!hasKan(state)) ctx.rinshan = false;
  if (ctx.rinshan) {
    ctx.ippatsu = false;
    ctx.lastTile = false;
  }
  if (ctx.chankan) ctx.lastTile = false;
  if (state.melds.length > 0 || ctx.riichi !== 'none' || ctx.lastTile) {
    ctx.tenhou = false;
    ctx.chihou = false;
  }
  if (ctx.seatWind !== 0) ctx.tenhou = false;
  if (ctx.seatWind === 0) ctx.chihou = false;
  return { ...state, ctx };
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'tapPalette':
      return normalize(tapPalette(state, action.tile));
    case 'removeConcealed':
      return normalize({
        ...state,
        concealed: state.concealed.filter((_, i) => i !== action.index),
      });
    case 'removeMeld':
      return normalize({ ...state, melds: state.melds.filter((_, i) => i !== action.index) });
    case 'clearWinning':
      return { ...state, winning: null };
    case 'removeDora':
      return { ...state, dora: state.dora.filter((_, i) => i !== action.index) };
    case 'removeUra':
      return { ...state, ura: state.ura.filter((_, i) => i !== action.index) };
    case 'cancelChi':
      return { ...state, chiPending: [], mode: 'hand' };
    case 'setMode':
      return { ...state, chiPending: [], mode: action.mode };
    case 'patchCtx':
      return normalize({ ...state, ctx: { ...state.ctx, ...action.patch } });
    case 'patchRules': {
      const rules = { ...state.rules, ...action.patch };
      localStorage.setItem(RULES_KEY, JSON.stringify(rules));
      return { ...state, rules };
    }
    case 'clearAll':
      return { ...initialState(), rules: state.rules, ctx: state.ctx, mode: 'hand' };
  }
}

/** Assemble the engine WinContext (ura only counts under riichi). */
export function toWinContext(state: AppState): WinContext {
  const { ctx } = state;
  return {
    winType: ctx.winType,
    roundWind: ctx.roundWind,
    seatWind: ctx.seatWind,
    riichi: ctx.riichi,
    ippatsu: ctx.ippatsu,
    doraIndicators: state.dora,
    uraDoraIndicators: ctx.riichi !== 'none' ? state.ura : [],
    honba: ctx.honba,
    riichiSticks: ctx.sticks,
    rinshan: ctx.rinshan,
    chankan: ctx.chankan,
    lastTile: ctx.lastTile,
    tenhou: ctx.tenhou,
    chihou: ctx.chihou,
  };
}
