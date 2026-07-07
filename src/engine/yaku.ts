import type { RuleConfig, TileKind, WinContext, YakuHit, YakuId } from './types';
import type { Parse, StandardParse } from './decompose';
import {
  CHUN,
  HAKU,
  HATSU,
  isDragon,
  isHonor,
  isTerminal,
  isTerminalOrHonor,
  isWindTile,
  numberOf,
  suitOf,
  windTileKind,
} from './tiles';

/** Precomputed facts about the whole hand, shared across parses. */
export interface HandView {
  /** Every tile kind in the hand, including meld tiles (kans contribute 4). */
  allKinds: TileKind[];
  /** No open melds (ankan allowed). */
  isMenzen: boolean;
  meldCount: number;
  /** Counts of concealed tiles including the winning tile (used for chuuren). */
  concealedCountsWithWin: number[];
}

export interface YakuDetection {
  yaku: YakuHit[];
  yakumanUnits: number;
}

const RYUUIISOU_KINDS = new Set([19, 20, 21, 23, 25, HATSU]); // 2346 8 sou + hatsu

function contextYaku(ctx: WinContext, isMenzen: boolean): YakuHit[] {
  const hits: YakuHit[] = [];
  if (ctx.riichi === 'double') hits.push({ id: 'doubleRiichi', han: 2 });
  else if (ctx.riichi === 'riichi') hits.push({ id: 'riichi', han: 1 });
  if (ctx.ippatsu) hits.push({ id: 'ippatsu', han: 1 });
  if (isMenzen && ctx.winType === 'tsumo') hits.push({ id: 'menzenTsumo', han: 1 });
  if (ctx.winType === 'tsumo' && ctx.rinshan) hits.push({ id: 'rinshan', han: 1 });
  if (ctx.winType === 'ron' && ctx.chankan) hits.push({ id: 'chankan', han: 1 });
  // A rinshan draw is not the live last tile: haitei does not combine with it.
  if (ctx.winType === 'tsumo' && ctx.lastTile && !ctx.rinshan) hits.push({ id: 'haitei', han: 1 });
  if (ctx.winType === 'ron' && ctx.lastTile) hits.push({ id: 'houtei', han: 1 });
  return hits;
}

function colorYaku(allKinds: TileKind[], isMenzen: boolean): YakuHit[] {
  const suits = new Set(allKinds.filter((k) => !isHonor(k)).map((k) => suitOf(k)));
  const hasHonor = allKinds.some(isHonor);
  if (suits.size !== 1) return [];
  if (hasHonor) return [{ id: 'honitsu', han: isMenzen ? 3 : 2 }];
  return [{ id: 'chinitsu', han: isMenzen ? 6 : 5 }];
}

function isYakuhaiPair(pairKind: TileKind, ctx: WinContext): boolean {
  return (
    isDragon(pairKind) ||
    pairKind === windTileKind(ctx.seatWind) ||
    pairKind === windTileKind(ctx.roundWind)
  );
}

function standardYakuman(parse: StandardParse, view: HandView, rules: RuleConfig): YakuHit[] {
  const hits: YakuHit[] = [];
  const { sets, pairKind } = parse;
  const triplets = sets.filter((s) => s.type !== 'run');
  const double = (n: number) => (rules.doubleYakuman ? n : 1);

  if (view.isMenzen && triplets.length === 4 && triplets.every((s) => s.concealed)) {
    if (parse.wait === 'tanki') hits.push({ id: 'suuankouTanki', han: 0, yakuman: double(2) });
    else hits.push({ id: 'suuankou', han: 0, yakuman: 1 });
  }

  if (triplets.filter((s) => isDragon(s.baseKind)).length === 3) {
    hits.push({ id: 'daisangen', han: 0, yakuman: 1 });
  }

  const windTriplets = triplets.filter((s) => isWindTile(s.baseKind)).length;
  if (windTriplets === 4) hits.push({ id: 'daisuushi', han: 0, yakuman: double(2) });
  else if (windTriplets === 3 && isWindTile(pairKind)) {
    hits.push({ id: 'shousuushi', han: 0, yakuman: 1 });
  }

  if (view.allKinds.every(isHonor)) hits.push({ id: 'tsuuiisou', han: 0, yakuman: 1 });
  if (view.allKinds.every(isTerminal)) hits.push({ id: 'chinroutou', han: 0, yakuman: 1 });
  if (view.allKinds.every((k) => RYUUIISOU_KINDS.has(k))) {
    hits.push({ id: 'ryuuiisou', han: 0, yakuman: 1 });
  }

  if (sets.filter((s) => s.type === 'kan').length === 4) {
    hits.push({ id: 'suukantsu', han: 0, yakuman: 1 });
  }

  // Chuuren poutou: fully concealed single-suit 1112345678999 + any extra.
  if (view.meldCount === 0) {
    const suits = new Set(view.allKinds.map((k) => suitOf(k)));
    if (suits.size === 1 && !isHonor(view.allKinds[0])) {
      const base = Math.floor(view.allKinds[0] / 9) * 9;
      const c = view.concealedCountsWithWin;
      let ok = c[base] >= 3 && c[base + 8] >= 3;
      for (let i = 1; i <= 7 && ok; i++) ok = c[base + i] >= 1;
      if (ok) {
        const cw = [...c];
        cw[parse.winningKind]--;
        let pure = cw[base] === 3 && cw[base + 8] === 3;
        for (let i = 1; i <= 7 && pure; i++) pure = cw[base + i] === 1;
        if (pure) hits.push({ id: 'junseiChuuren', han: 0, yakuman: double(2) });
        else hits.push({ id: 'chuuren', han: 0, yakuman: 1 });
      }
    }
  }

  return hits;
}

function standardYaku(
  parse: StandardParse,
  view: HandView,
  ctx: WinContext,
  rules: RuleConfig,
): YakuHit[] {
  const hits: YakuHit[] = [];
  const { sets, pairKind } = parse;
  const menzen = view.isMenzen;
  const runs = sets.filter((s) => s.type === 'run');
  const triplets = sets.filter((s) => s.type !== 'run');

  hits.push(...contextYaku(ctx, menzen));

  if (menzen && runs.length === 4 && parse.wait === 'ryanmen' && !isYakuhaiPair(pairKind, ctx)) {
    hits.push({ id: 'pinfu', han: 1 });
  }

  if ((menzen || rules.kuitan) && view.allKinds.every((k) => !isTerminalOrHonor(k))) {
    hits.push({ id: 'tanyao', han: 1 });
  }

  if (menzen) {
    const runCounts = new Map<TileKind, number>();
    for (const r of runs) runCounts.set(r.baseKind, (runCounts.get(r.baseKind) ?? 0) + 1);
    let peikou = 0;
    for (const c of runCounts.values()) peikou += Math.floor(c / 2);
    if (peikou === 2) hits.push({ id: 'ryanpeikou', han: 3 });
    else if (peikou === 1) hits.push({ id: 'iipeiko', han: 1 });
  }

  const dragonIds: Record<number, YakuId> = {
    [HAKU]: 'yakuhaiHaku',
    [HATSU]: 'yakuhaiHatsu',
    [CHUN]: 'yakuhaiChun',
  };
  for (const t of triplets) {
    if (isDragon(t.baseKind)) hits.push({ id: dragonIds[t.baseKind], han: 1 });
    if (t.baseKind === windTileKind(ctx.seatWind)) hits.push({ id: 'yakuhaiSeatWind', han: 1 });
    if (t.baseKind === windTileKind(ctx.roundWind)) hits.push({ id: 'yakuhaiRoundWind', han: 1 });
  }

  const runBases = new Set(runs.map((r) => r.baseKind));
  let sanshokuDoujun = false;
  for (let n = 0; n <= 6 && !sanshokuDoujun; n++) {
    sanshokuDoujun = runBases.has(n) && runBases.has(n + 9) && runBases.has(n + 18);
  }
  if (sanshokuDoujun) hits.push({ id: 'sanshokuDoujun', han: menzen ? 2 : 1 });

  let ittsu = false;
  for (const offset of [0, 9, 18]) {
    if (runBases.has(offset) && runBases.has(offset + 3) && runBases.has(offset + 6)) ittsu = true;
  }
  if (ittsu) hits.push({ id: 'ittsu', han: menzen ? 2 : 1 });

  const tripletKinds = new Set(triplets.map((t) => t.baseKind));
  let sanshokuDoukou = false;
  for (let n = 0; n <= 8 && !sanshokuDoukou; n++) {
    sanshokuDoukou = tripletKinds.has(n) && tripletKinds.has(n + 9) && tripletKinds.has(n + 18);
  }
  if (sanshokuDoukou) hits.push({ id: 'sanshokuDoukou', han: 2 });

  if (triplets.length === 4) hits.push({ id: 'toitoi', han: 2 });

  if (triplets.filter((s) => s.concealed).length === 3) hits.push({ id: 'sanankou', han: 2 });

  if (sets.filter((s) => s.type === 'kan').length === 3) hits.push({ id: 'sankantsu', han: 2 });

  const allTerminalOrHonor = view.allKinds.every(isTerminalOrHonor);
  if (allTerminalOrHonor) {
    hits.push({ id: 'honroutou', han: 2 });
  } else if (runs.length > 0) {
    // Chanta/junchan require at least one run (otherwise the hand is honroutou).
    const setOk = (s: (typeof sets)[number]): boolean =>
      s.type === 'run'
        ? numberOf(s.baseKind) === 1 || numberOf(s.baseKind) === 7
        : isTerminalOrHonor(s.baseKind);
    if (sets.every(setOk) && isTerminalOrHonor(pairKind)) {
      const hasHonor = view.allKinds.some(isHonor);
      if (hasHonor) hits.push({ id: 'chanta', han: menzen ? 2 : 1 });
      else hits.push({ id: 'junchan', han: menzen ? 3 : 2 });
    }
  }

  const dragonTriplets = triplets.filter((s) => isDragon(s.baseKind)).length;
  if (dragonTriplets === 2 && isDragon(pairKind)) hits.push({ id: 'shousangen', han: 2 });

  hits.push(...colorYaku(view.allKinds, menzen));

  return hits;
}

function chiitoiYaku(view: HandView, ctx: WinContext): YakuHit[] {
  const hits: YakuHit[] = [];
  hits.push(...contextYaku(ctx, true));
  hits.push({ id: 'chiitoitsu', han: 2 });
  if (view.allKinds.every((k) => !isTerminalOrHonor(k))) hits.push({ id: 'tanyao', han: 1 });
  if (view.allKinds.every(isTerminalOrHonor)) hits.push({ id: 'honroutou', han: 2 });
  hits.push(...colorYaku(view.allKinds, true));
  return hits;
}

function chiitoiYakuman(view: HandView): YakuHit[] {
  if (view.allKinds.every(isHonor)) return [{ id: 'tsuuiisou', han: 0, yakuman: 1 }];
  return [];
}

/** Canonical display order for yaku. */
const YAKU_ORDER: YakuId[] = [
  'tenhou',
  'chihou',
  'kokushi13Wait',
  'kokushi',
  'suuankouTanki',
  'suuankou',
  'daisangen',
  'daisuushi',
  'shousuushi',
  'tsuuiisou',
  'chinroutou',
  'ryuuiisou',
  'junseiChuuren',
  'chuuren',
  'suukantsu',
  'doubleRiichi',
  'riichi',
  'ippatsu',
  'menzenTsumo',
  'pinfu',
  'tanyao',
  'iipeiko',
  'yakuhaiHaku',
  'yakuhaiHatsu',
  'yakuhaiChun',
  'yakuhaiSeatWind',
  'yakuhaiRoundWind',
  'sanshokuDoujun',
  'ittsu',
  'chanta',
  'chiitoitsu',
  'toitoi',
  'sanankou',
  'sankantsu',
  'sanshokuDoukou',
  'honroutou',
  'shousangen',
  'honitsu',
  'junchan',
  'ryanpeikou',
  'chinitsu',
  'rinshan',
  'chankan',
  'haitei',
  'houtei',
  'dora',
  'akaDora',
  'uraDora',
];

export function sortYaku(hits: YakuHit[]): YakuHit[] {
  return [...hits].sort((a, b) => YAKU_ORDER.indexOf(a.id) - YAKU_ORDER.indexOf(b.id));
}

export function detectYaku(
  parse: Parse,
  view: HandView,
  ctx: WinContext,
  rules: RuleConfig,
): YakuDetection {
  let yakuman: YakuHit[] = [];
  if (ctx.tenhou) yakuman.push({ id: 'tenhou', han: 0, yakuman: 1 });
  if (ctx.chihou) yakuman.push({ id: 'chihou', han: 0, yakuman: 1 });

  if (parse.kind === 'kokushi') {
    if (parse.thirteenWait && rules.doubleYakuman) {
      yakuman.push({ id: 'kokushi13Wait', han: 0, yakuman: 2 });
    } else {
      yakuman.push({ id: 'kokushi', han: 0, yakuman: 1 });
    }
  } else if (parse.kind === 'chiitoi') {
    yakuman.push(...chiitoiYakuman(view));
  } else {
    yakuman.push(...standardYakuman(parse, view, rules));
  }

  if (yakuman.length > 0) {
    if (!rules.multipleYakuman) {
      const best = yakuman.reduce((a, b) => ((b.yakuman ?? 0) > (a.yakuman ?? 0) ? b : a));
      yakuman = [best];
    }
    const units = yakuman.reduce((sum, h) => sum + (h.yakuman ?? 0), 0);
    return { yaku: sortYaku(yakuman), yakumanUnits: units };
  }

  const yaku =
    parse.kind === 'chiitoi'
      ? chiitoiYaku(view, ctx)
      : standardYaku(parse as StandardParse, view, ctx, rules);
  return { yaku: sortYaku(yaku), yakumanUnits: 0 };
}
