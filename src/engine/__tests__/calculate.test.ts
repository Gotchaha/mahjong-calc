import { describe, expect, it } from 'vitest';
import { calculate } from '../index';
import { parseTiles } from '../tiles';
import { ankan, calcOk, chi, makeCtx, makeHand, minkan, pon, yakuMap } from './helpers';

describe('fu calculation', () => {
  it('pinfu tsumo is 20 fu (400/700)', () => {
    const r = calcOk(makeHand('23567m234p56799s', '4m'), makeCtx({ winType: 'tsumo' }));
    expect(yakuMap(r)).toEqual({ menzenTsumo: 1, pinfu: 1 });
    expect(r.fu).toBe(20);
    expect(r.payments).toEqual({ total: 1500, fromDealer: 700, fromNonDealer: 400 });
  });

  it('pinfu ron is 30 fu (1000)', () => {
    const r = calcOk(makeHand('23567m234p56799s', '4m'), makeCtx());
    expect(yakuMap(r)).toEqual({ pinfu: 1 });
    expect(r.fu).toBe(30);
    expect(r.payments.total).toBe(1000);
  });

  it('chiitoitsu is fixed 25 fu', () => {
    const r = calcOk(makeHand('1199m3388p55s112z', '2z'), makeCtx());
    expect(yakuMap(r)).toEqual({ chiitoitsu: 2 });
    expect(r.fu).toBe(25);
    expect(r.payments.total).toBe(1600);
  });

  it('terminal ankan scores 32 fu', () => {
    const r = calcOk(
      makeHand('23455m67p567s', '8p', [ankan('9999p')]),
      makeCtx({ winType: 'tsumo' }),
    );
    expect(yakuMap(r)).toEqual({ menzenTsumo: 1 });
    expect(r.fu).toBe(60); // 20 + 32 + 2 tsumo = 54 -> 60
    expect(r.payments).toEqual({ total: 2000, fromDealer: 1000, fromNonDealer: 500 });
  });

  it('open pinfu-shaped ron is bumped to 30 fu', () => {
    const r = calcOk(makeHand('23567m56788s', '4m', [chi('678p')]), makeCtx());
    expect(yakuMap(r)).toEqual({ tanyao: 1 });
    expect(r.fuItems.some((i) => i.type === 'openPinfu')).toBe(true);
    expect(r.fu).toBe(30);
    expect(r.payments.total).toBe(1000);
  });

  it('double wind pair fu follows the rule switch', () => {
    const hand = makeHand('345m456p78999s11z', '6s');
    const ctx = makeCtx({ seatWind: 0, roundWind: 0, riichi: 'riichi' });
    // 20 + 10 menzen ron + 8 anko 999s + 4 double-East pair = 42 -> 50
    expect(calcOk(hand, ctx).fu).toBe(50);
    expect(calcOk(hand, ctx, { doubleWindPairFu: 2 }).fu).toBe(40);
  });

  it('tanki wait adds 2 fu', () => {
    const r = calcOk(makeHand('234567m234p567s8s', '8s'), makeCtx({ riichi: 'riichi' }));
    expect(r.fu).toBe(40); // 20 + 10 + 2 tanki = 32 -> 40
  });

  it('kanchan wait adds 2 fu', () => {
    const r = calcOk(makeHand('46m234m234p567s11z', '5m'), makeCtx({ riichi: 'riichi' }));
    expect(r.fu).toBe(40); // 20 + 10 + 2 kanchan = 32 -> 40
  });
});

describe('yaku detection', () => {
  it('seat wind triplet only counts the seat yaku', () => {
    const r = calcOk(makeHand('22z234m567p567s99s', '2z'), makeCtx());
    expect(yakuMap(r)).toEqual({ yakuhaiSeatWind: 1 });
    expect(r.fu).toBe(40); // 20 + 10 + 4 ron-completed honor triplet = 34 -> 40
  });

  it('double East triplet counts seat and round wind', () => {
    const r = calcOk(makeHand('111z234m567p567s9s', '9s'), makeCtx({ seatWind: 0, roundWind: 0 }));
    expect(yakuMap(r)).toEqual({ yakuhaiSeatWind: 1, yakuhaiRoundWind: 1 });
    expect(r.payments.total).toBe(3900); // dealer ron 2 han 40 fu
  });

  it('closed sanshoku with pinfu and tanyao', () => {
    const hand = makeHand('23456m234p234s88s', '7m');
    const r = calcOk(hand, makeCtx());
    expect(yakuMap(r)).toEqual({ pinfu: 1, tanyao: 1, sanshokuDoujun: 2 });
    expect(r.payments.total).toBe(7700); // 4 han 30 fu
    expect(calcOk(hand, makeCtx(), { kiriageMangan: true }).payments.total).toBe(8000);
  });

  it('open sanshoku drops to 1 han', () => {
    const r = calcOk(makeHand('23456m234s88s', '7m', [chi('234p')]), makeCtx());
    expect(yakuMap(r)).toEqual({ tanyao: 1, sanshokuDoujun: 1 });
  });

  it('ittsu with pinfu', () => {
    const r = calcOk(makeHand('12345678m234p99s', '9m'), makeCtx());
    expect(yakuMap(r)).toEqual({ pinfu: 1, ittsu: 2 });
    expect(r.payments.total).toBe(3900); // 3 han 30 fu
  });

  it('chanta with a round wind triplet', () => {
    const r = calcOk(makeHand('12399m789p11z789s', '1z'), makeCtx());
    expect(yakuMap(r)).toEqual({ chanta: 2, yakuhaiRoundWind: 1 });
    expect(r.payments.total).toBe(5200); // 3 han 40 fu
  });

  it('junchan penchan', () => {
    const r = calcOk(makeHand('12399m789p12789s', '3s'), makeCtx());
    expect(yakuMap(r)).toEqual({ junchan: 3 });
    expect(r.fu).toBe(40); // 20 + 10 + 2 penchan = 32 -> 40
  });

  it('ron on the fourth triplet gives toitoi + sanankou, not suuankou', () => {
    const r = calcOk(makeHand('11155m222p333s44z', '4z'), makeCtx());
    expect(yakuMap(r)).toEqual({ toitoi: 2, sanankou: 2 });
    expect(r.limit).toBe('mangan'); // 4 han 50 fu
    expect(r.payments.total).toBe(8000);
  });

  it('shousangen with both dragon triplets counted', () => {
    const r = calcOk(makeHand('123m456p5556667z', '7z'), makeCtx());
    expect(yakuMap(r)).toEqual({ shousangen: 2, yakuhaiHaku: 1, yakuhaiHatsu: 1 });
    expect(r.limit).toBe('mangan'); // 4 han 50 fu
  });

  it('honroutou stacks with toitoi and sanankou', () => {
    const r = calcOk(makeHand('111m999m111p99p11z', '9p'), makeCtx());
    expect(yakuMap(r)).toEqual({ toitoi: 2, sanankou: 2, honroutou: 2 });
    expect(r.limit).toBe('haneman');
  });

  it('open honitsu with ittsu and round wind', () => {
    const r = calcOk(makeHand('12345689m99m', '7m', [pon('111z')]), makeCtx());
    expect(yakuMap(r)).toEqual({ honitsu: 2, ittsu: 1, yakuhaiRoundWind: 1 });
    expect(r.payments.total).toBe(7700); // 4 han 30 fu
  });

  it('sankantsu with big fu', () => {
    const r = calcOk(
      makeHand('456m7z', '7z', [ankan('1111m'), minkan('2222p'), minkan('3333s')]),
      makeCtx(),
    );
    expect(yakuMap(r)).toEqual({ sankantsu: 2 });
    expect(r.fu).toBe(80); // 20 + 32 + 8 + 8 + 2 chun pair + 2 tanki = 72 -> 80
    expect(r.payments.total).toBe(5200);
  });

  it('rinshan on a kan replacement tile', () => {
    const r = calcOk(
      makeHand('234m567m22s67s', '8s', [minkan('5555p')]),
      makeCtx({ winType: 'tsumo', rinshan: true }),
    );
    expect(yakuMap(r)).toEqual({ rinshan: 1, tanyao: 1 });
    expect(r.payments.total).toBe(2000); // 2 han 30 fu tsumo
  });

  it('haitei does not combine with rinshan', () => {
    const r = calcOk(
      makeHand('234m567m22s67s', '8s', [minkan('5555p')]),
      makeCtx({ winType: 'tsumo', rinshan: true, lastTile: true }),
    );
    expect(yakuMap(r).haitei).toBeUndefined();
    expect(yakuMap(r).rinshan).toBe(1);
  });

  it('haitei and houtei from the last tile', () => {
    const hand = makeHand('23567m234p56799s', '4m');
    const tsumo = calcOk(hand, makeCtx({ winType: 'tsumo', lastTile: true }));
    expect(yakuMap(tsumo).haitei).toBe(1);
    const ron = calcOk(hand, makeCtx({ lastTile: true }));
    expect(yakuMap(ron).houtei).toBe(1);
  });

  it('chankan', () => {
    const r = calcOk(makeHand('46m234m234p567s11z', '5m'), makeCtx({ chankan: true }));
    expect(yakuMap(r)).toEqual({ chankan: 1 });
  });

  it('double riichi', () => {
    const r = calcOk(makeHand('23567m234p56799s', '4m'), makeCtx({ riichi: 'double' }));
    expect(yakuMap(r)).toEqual({ doubleRiichi: 2, pinfu: 1 });
  });
});

describe('takame (highest interpretation wins)', () => {
  it('prefers ryanpeikou over chiitoitsu', () => {
    const r = calcOk(makeHand('2233445566778p', '8p'), makeCtx());
    expect(yakuMap(r)).toEqual({ ryanpeikou: 3, chinitsu: 6, tanyao: 1, pinfu: 1 });
    expect(r.han).toBe(11);
    expect(r.limit).toBe('sanbaiman');
    expect(r.payments.total).toBe(24000);
  });

  it('prefers the higher-fu parse on equal han', () => {
    const r = calcOk(makeHand('11122233378m55m', '9m'), makeCtx());
    expect(yakuMap(r).sanankou).toBe(2);
    expect(r.han).toBe(8);
    expect(r.fu).toBe(50);
    expect(r.limit).toBe('baiman');
  });
});

describe('dora', () => {
  it('counts dora, aka and ura', () => {
    const r = calcOk(
      makeHand('23067m234p56799s', '4m'),
      makeCtx({
        winType: 'tsumo',
        riichi: 'riichi',
        ippatsu: true,
        doraIndicators: parseTiles('3m'),
        uraDoraIndicators: parseTiles('8s'),
      }),
    );
    expect(yakuMap(r)).toEqual({
      riichi: 1,
      ippatsu: 1,
      menzenTsumo: 1,
      pinfu: 1,
      dora: 1,
      akaDora: 1,
      uraDora: 2,
    });
    expect(r.han).toBe(8);
    expect(r.limit).toBe('baiman');
  });

  it('ignores ura dora without riichi', () => {
    const r = calcOk(
      makeHand('23567m234p56799s', '4m'),
      makeCtx({ winType: 'tsumo', uraDoraIndicators: parseTiles('8s') }),
    );
    expect(yakuMap(r).uraDora).toBeUndefined();
  });

  it('dora alone is not a yaku', () => {
    const result = calculate(
      makeHand('23567m56788s', '4m', [chi('789p')]),
      makeCtx({ doraIndicators: parseTiles('1m') }),
    );
    expect(result).toMatchObject({ ok: false, error: 'no-yaku' });
  });

  it('kazoe yakuman at 13 han, sanbaiman when disabled', () => {
    const hand = makeHand('1122446677889p', '9p');
    const ctx = makeCtx({
      winType: 'tsumo',
      riichi: 'riichi',
      ippatsu: true,
      doraIndicators: parseTiles('8p'),
    });
    const r = calcOk(hand, ctx);
    expect(r.han).toBe(13); // chiitoi 2 + chinitsu 6 + riichi/ippatsu/tsumo 3 + dora 2
    expect(r.limit).toBe('kazoeYakuman');
    expect(calcOk(hand, ctx, { kazoeYakuman: false }).limit).toBe('sanbaiman');
  });
});

describe('yakuman', () => {
  it('kokushi thirteen-sided wait is double yakuman', () => {
    const r = calcOk(makeHand('19m19p19s1234567z', '1m'), makeCtx());
    expect(yakuMap(r)).toEqual({ kokushi13Wait: 2 });
    expect(r.payments.total).toBe(64000);
    const single = calcOk(makeHand('19m19p19s1234567z', '1m'), makeCtx(), {
      doubleYakuman: false,
    });
    expect(yakuMap(single)).toEqual({ kokushi: 1 });
    expect(single.payments.total).toBe(32000);
  });

  it('kokushi with a normal wait is single yakuman', () => {
    const r = calcOk(makeHand('119m19p19s123456z', '7z'), makeCtx());
    expect(yakuMap(r)).toEqual({ kokushi: 1 });
  });

  it('suuankou on a tsumo shanpon, but not on ron', () => {
    const hand = makeHand('11155m222p333s44z', '4z');
    const tsumo = calcOk(hand, makeCtx({ winType: 'tsumo' }));
    expect(yakuMap(tsumo)).toEqual({ suuankou: 1 });
    expect(tsumo.payments).toEqual({ total: 32000, fromDealer: 16000, fromNonDealer: 8000 });
    const ron = calcOk(hand, makeCtx());
    expect(yakuMap(ron).suuankou).toBeUndefined();
  });

  it('suuankou tanki is double yakuman even on ron', () => {
    const r = calcOk(makeHand('1114m222p333555s', '4m'), makeCtx());
    expect(yakuMap(r)).toEqual({ suuankouTanki: 2 });
    expect(r.payments.total).toBe(64000);
  });

  it('daisangen', () => {
    const r = calcOk(makeHand('123m99p55566677z', '7z'), makeCtx());
    expect(yakuMap(r)).toEqual({ daisangen: 1 });
  });

  it('stacks daisuushi + tsuuiisou + suuankou', () => {
    const hand = makeHand('111222333z44z55z', '4z');
    const r = calcOk(hand, makeCtx({ winType: 'tsumo' }));
    expect(yakuMap(r)).toEqual({ daisuushi: 2, tsuuiisou: 1, suuankou: 1 });
    expect(r.yakumanUnits).toBe(4);
    expect(r.payments.total).toBe(128000);
    const single = calcOk(hand, makeCtx({ winType: 'tsumo' }), { multipleYakuman: false });
    expect(single.yakumanUnits).toBe(2); // best single yakuman (daisuushi)
  });

  it('shousuushi', () => {
    const r = calcOk(makeHand('23m111222333z44z', '4m'), makeCtx());
    expect(yakuMap(r)).toEqual({ shousuushi: 1 });
  });

  it('chinroutou', () => {
    const r = calcOk(makeHand('111999m1199p999s', '9p'), makeCtx());
    expect(yakuMap(r)).toEqual({ chinroutou: 1 });
  });

  it('ryuuiisou', () => {
    const r = calcOk(makeHand('22334466888s66z', '6z'), makeCtx());
    expect(yakuMap(r)).toEqual({ ryuuiisou: 1 });
  });

  it('junsei chuuren on the nine-sided wait', () => {
    const r = calcOk(makeHand('1112345678999m', '5m'), makeCtx());
    expect(yakuMap(r)).toEqual({ junseiChuuren: 2 });
  });

  it('regular chuuren otherwise', () => {
    const r = calcOk(makeHand('1112345567899m', '9m'), makeCtx());
    expect(yakuMap(r)).toEqual({ chuuren: 1 });
  });

  it('suukantsu', () => {
    const r = calcOk(
      makeHand('6z', '6z', [ankan('1111m'), minkan('2222p'), minkan('3333s'), ankan('5555z')]),
      makeCtx(),
    );
    expect(yakuMap(r)).toEqual({ suukantsu: 1 });
  });

  it('tenhou', () => {
    const r = calcOk(
      makeHand('23567m234p56799s', '4m'),
      makeCtx({ winType: 'tsumo', seatWind: 0, tenhou: true }),
    );
    expect(yakuMap(r)).toEqual({ tenhou: 1 });
    expect(r.payments).toEqual({ total: 48000, fromNonDealer: 16000 });
  });
});

describe('rule switches and errors', () => {
  it('kuitan off rejects open tanyao', () => {
    const hand = makeHand('345m678m22s56s', '7s', [chi('234p')]);
    expect(calcOk(hand, makeCtx()).han).toBe(1);
    expect(calculate(hand, makeCtx(), { kuitan: false })).toMatchObject({
      ok: false,
      error: 'no-yaku',
    });
  });

  it('rejects malformed hands', () => {
    expect(calculate(makeHand('23567m234p567888s', '4m'), makeCtx())).toMatchObject({
      ok: false,
      error: 'invalid-hand',
    });
    // Five copies of one tile.
    expect(calculate(makeHand('55555m234p56788s', '4m'), makeCtx())).toMatchObject({
      ok: false,
      error: 'invalid-hand',
    });
  });

  it('rejects inconsistent context', () => {
    const open = makeHand('23567m56788s', '4m', [chi('678p')]);
    expect(calculate(open, makeCtx({ riichi: 'riichi' }))).toMatchObject({
      ok: false,
      error: 'invalid-context',
    });
    expect(calculate(makeHand('23567m234p56799s', '4m'), makeCtx({ ippatsu: true }))).toMatchObject(
      { ok: false, error: 'invalid-context' },
    );
    // A robbed kan tile is not a discard, so chankan + houtei is impossible.
    expect(
      calculate(makeHand('23567m234p56799s', '4m'), makeCtx({ chankan: true, lastTile: true })),
    ).toMatchObject({ ok: false, error: 'invalid-context' });
  });

  it('rejects non-winning shapes', () => {
    expect(calculate(makeHand('123m456p789s39s12z', '3s'), makeCtx())).toMatchObject({
      ok: false,
      error: 'not-winning',
    });
  });
});
