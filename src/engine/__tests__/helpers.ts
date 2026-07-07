import { expect } from 'vitest';
import type { HandInput, Meld, RuleConfig, ScoreResult, WinContext, YakuId } from '../types';
import { parseTile, parseTiles } from '../tiles';
import { calculate } from '../index';

/** Default context: non-dealer (South seat), East round, ron, nothing special. */
export function makeCtx(overrides: Partial<WinContext> = {}): WinContext {
  return {
    winType: 'ron',
    roundWind: 0,
    seatWind: 1,
    riichi: 'none',
    ippatsu: false,
    doraIndicators: [],
    uraDoraIndicators: [],
    honba: 0,
    riichiSticks: 0,
    rinshan: false,
    chankan: false,
    lastTile: false,
    tenhou: false,
    chihou: false,
    ...overrides,
  };
}

export const chi = (tiles: string): Meld => ({ type: 'chi', tiles: parseTiles(tiles) });
export const pon = (tiles: string): Meld => ({ type: 'pon', tiles: parseTiles(tiles) });
export const minkan = (tiles: string): Meld => ({ type: 'minkan', tiles: parseTiles(tiles) });
export const ankan = (tiles: string): Meld => ({ type: 'ankan', tiles: parseTiles(tiles) });

export function makeHand(concealed: string, winning: string, melds: Meld[] = []): HandInput {
  return { concealed: parseTiles(concealed), melds, winningTile: parseTile(winning) };
}

/** Calculate and assert success. */
export function calcOk(hand: HandInput, ctx: WinContext, rules?: Partial<RuleConfig>): ScoreResult {
  const result = calculate(hand, ctx, rules);
  expect(
    result.ok,
    `expected success, got ${!result.ok ? result.error + ': ' + result.detail : ''}`,
  ).toBe(true);
  return result as ScoreResult;
}

/** Yaku ids mapped to han (yakuman hits map to their unit count). */
export function yakuMap(result: ScoreResult): Partial<Record<YakuId, number>> {
  const map: Partial<Record<YakuId, number>> = {};
  for (const hit of result.yaku) map[hit.id] = hit.yakuman ?? hit.han;
  return map;
}
