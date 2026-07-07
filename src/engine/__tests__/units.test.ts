import { describe, expect, it } from 'vitest';
import { formatTiles, nextDoraKind, parseTile, parseTiles } from '../tiles';
import { enumerateParses } from '../decompose';
import { countKinds } from '../tiles';
import { basePointsFor, scorePayments } from '../score';
import { DEFAULT_RULES } from '../rules';
import { makeCtx } from './helpers';

describe('tiles', () => {
  it('parses and formats notation round-trip', () => {
    const tiles = parseTiles('123m055p777z');
    expect(tiles).toHaveLength(9);
    expect(formatTiles(tiles)).toBe('123m055p777z');
  });

  it('parses red fives', () => {
    const red = parseTile('0m');
    expect(red.kind).toBe(4); // 5 man
    expect(red.red).toBe(true);
  });

  it('rejects bad notation', () => {
    expect(() => parseTiles('12x')).toThrow();
    expect(() => parseTiles('8z')).toThrow();
    expect(() => parseTiles('123')).toThrow();
  });

  it('computes dora from indicators with wrap-around', () => {
    expect(nextDoraKind(parseTile('9m').kind)).toBe(parseTile('1m').kind);
    expect(nextDoraKind(parseTile('4p').kind)).toBe(parseTile('5p').kind);
    expect(nextDoraKind(parseTile('4z').kind)).toBe(parseTile('1z').kind); // North -> East
    expect(nextDoraKind(parseTile('7z').kind)).toBe(parseTile('5z').kind); // Chun -> Haku
    expect(nextDoraKind(parseTile('1z').kind)).toBe(parseTile('2z').kind); // East -> South
  });
});

describe('decompose', () => {
  const parsesOf = (tiles14: string, winning: string) =>
    enumerateParses(countKinds(parseTiles(tiles14)), parseTile(winning).kind, [], 'ron');

  it('finds both chiitoi and ryanpeikou readings', () => {
    const parses = parsesOf('22334455667788p', '2p');
    expect(parses.some((p) => p.kind === 'chiitoi')).toBe(true);
    expect(parses.some((p) => p.kind === 'standard')).toBe(true);
  });

  it('detects kokushi thirteen-sided wait', () => {
    const thirteen = parsesOf('19m19p19s12345677z', '7z');
    expect(thirteen).toEqual([expect.objectContaining({ kind: 'kokushi', thirteenWait: true })]);
    const single = parsesOf('19m19p19s12345677z', '1m');
    expect(single).toEqual([expect.objectContaining({ kind: 'kokushi', thirteenWait: false })]);
  });

  it('classifies waits', () => {
    // 78m waiting 6/9 is ryanmen even when won on the 9.
    const ryanmen = parsesOf('789m234m234p567s11z', '9m');
    expect(ryanmen.some((p) => p.kind === 'standard' && p.wait === 'ryanmen')).toBe(true);
    // 12m waiting 3 is penchan.
    const penchan = parsesOf('123m234m234p567s11z', '3m');
    expect(penchan.some((p) => p.kind === 'standard' && p.wait === 'penchan')).toBe(true);
    // 46m waiting 5 is kanchan.
    const kanchan = parsesOf('456m234m234p567s11z', '5m');
    expect(kanchan.some((p) => p.kind === 'standard' && p.wait === 'kanchan')).toBe(true);
  });

  it('returns nothing for a non-winning shape', () => {
    expect(parsesOf('123m456p789s339s12z', '3s')).toHaveLength(0);
  });
});

describe('score table', () => {
  const base = (han: number, fu: number) => basePointsFor(han, fu, 0, DEFAULT_RULES);

  it('computes raw base points below mangan', () => {
    expect(base(1, 30)).toEqual({ basePoints: 240, limit: 'none' });
    expect(base(2, 25)).toEqual({ basePoints: 400, limit: 'none' });
    expect(base(4, 30)).toEqual({ basePoints: 1920, limit: 'none' });
    expect(base(3, 60)).toEqual({ basePoints: 1920, limit: 'none' });
  });

  it('applies limit tiers', () => {
    expect(base(4, 40)).toEqual({ basePoints: 2000, limit: 'mangan' });
    expect(base(5, 30)).toEqual({ basePoints: 2000, limit: 'mangan' });
    expect(base(6, 30)).toEqual({ basePoints: 3000, limit: 'haneman' });
    expect(base(8, 30)).toEqual({ basePoints: 4000, limit: 'baiman' });
    expect(base(11, 30)).toEqual({ basePoints: 6000, limit: 'sanbaiman' });
    expect(base(13, 30)).toEqual({ basePoints: 8000, limit: 'kazoeYakuman' });
    expect(basePointsFor(13, 30, 0, { ...DEFAULT_RULES, kazoeYakuman: false })).toEqual({
      basePoints: 6000,
      limit: 'sanbaiman',
    });
    expect(basePointsFor(0, 0, 2, DEFAULT_RULES)).toEqual({ basePoints: 16000, limit: 'yakuman' });
  });

  it('applies kiriage mangan only when enabled', () => {
    const kiriage = { ...DEFAULT_RULES, kiriageMangan: true };
    expect(basePointsFor(4, 30, 0, kiriage)).toEqual({ basePoints: 2000, limit: 'mangan' });
    expect(basePointsFor(3, 60, 0, kiriage)).toEqual({ basePoints: 2000, limit: 'mangan' });
    expect(basePointsFor(4, 25, 0, kiriage).limit).toBe('none');
  });

  it('splits payments correctly', () => {
    // Non-dealer ron 1 han 30 fu: 240 * 4 = 960 -> 1000.
    expect(scorePayments(240, makeCtx())).toEqual({ total: 1000, fromDiscarder: 1000 });
    // Dealer ron: 240 * 6 = 1440 -> 1500.
    expect(scorePayments(240, makeCtx({ seatWind: 0 }))).toEqual({
      total: 1500,
      fromDiscarder: 1500,
    });
    // Non-dealer tsumo 2 han 25 fu (base 400): 800 / 400 / 400.
    expect(scorePayments(400, makeCtx({ winType: 'tsumo' }))).toEqual({
      total: 1600,
      fromDealer: 800,
      fromNonDealer: 400,
    });
    // Dealer tsumo mangan: 4000 all.
    expect(scorePayments(2000, makeCtx({ winType: 'tsumo', seatWind: 0 }))).toEqual({
      total: 12000,
      fromNonDealer: 4000,
    });
  });

  it('adds honba and riichi sticks', () => {
    expect(scorePayments(240, makeCtx({ honba: 2, riichiSticks: 1 }))).toEqual({
      total: 2600,
      fromDiscarder: 1600,
    });
    expect(scorePayments(400, makeCtx({ winType: 'tsumo', honba: 1, riichiSticks: 2 }))).toEqual({
      total: 3900,
      fromDealer: 900,
      fromNonDealer: 500,
    });
  });
});
