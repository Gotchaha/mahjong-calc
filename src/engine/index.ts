import type {
  CalcError,
  CalcOutput,
  HandInput,
  Meld,
  RuleConfig,
  ScoreResult,
  Tile,
  WinContext,
  YakuHit,
} from './types';
import { countKinds, isFive, isHonor, nextDoraKind, numberOf, suitOf } from './tiles';
import { enumerateParses } from './decompose';
import { detectYaku, sortYaku, type HandView } from './yaku';
import { calcFu } from './fu';
import { scoreHand } from './score';
import { withDefaults } from './rules';

export * from './types';
export * as tiles from './tiles';
export { DEFAULT_RULES, withDefaults } from './rules';
export { basePointsFor, scorePayments } from './score';
export type { Parse, ParsedSet, StandardParse, WaitType } from './decompose';

function err(error: CalcError['error'], detail: string): CalcError {
  return { ok: false, error, detail };
}

function validMeld(meld: Meld): boolean {
  const kinds = meld.tiles.map((t) => t.kind).sort((a, b) => a - b);
  if (meld.type === 'chi') {
    return (
      kinds.length === 3 &&
      !isHonor(kinds[0]) &&
      numberOf(kinds[0]) <= 7 &&
      kinds[1] === kinds[0] + 1 &&
      kinds[2] === kinds[0] + 2
    );
  }
  const size = meld.type === 'pon' ? 3 : 4;
  return kinds.length === size && kinds.every((k) => k === kinds[0]);
}

function validateHand(hand: HandInput, ctx: WinContext): CalcError | null {
  for (const meld of hand.melds) {
    if (!validMeld(meld)) return err('invalid-hand', `Malformed ${meld.type} meld`);
  }
  const expected = 13 - 3 * hand.melds.length;
  if (hand.concealed.length !== expected) {
    return err(
      'invalid-hand',
      `Expected ${expected} concealed tiles for ${hand.melds.length} meld(s), got ${hand.concealed.length}`,
    );
  }

  const allTiles = [
    ...hand.concealed,
    ...hand.melds.flatMap((m) => m.tiles),
    hand.winningTile,
    ...ctx.doraIndicators,
    ...(ctx.riichi !== 'none' ? ctx.uraDoraIndicators : []),
  ];
  const counts = countKinds(allTiles);
  for (let k = 0; k < 34; k++) {
    if (counts[k] > 4) return err('invalid-hand', `More than 4 copies of tile kind ${k}`);
  }
  const redsBySuit = new Map<string, number>();
  for (const t of allTiles) {
    if (!t.red) continue;
    if (!isFive(t.kind)) return err('invalid-hand', 'Red tile that is not a five');
    const s = suitOf(t.kind);
    redsBySuit.set(s, (redsBySuit.get(s) ?? 0) + 1);
    if ((redsBySuit.get(s) ?? 0) > 1) {
      return err('invalid-hand', `More than one red five in suit ${s}`);
    }
  }
  return null;
}

function validateContext(hand: HandInput, ctx: WinContext, isMenzen: boolean): CalcError | null {
  if (ctx.riichi !== 'none' && !isMenzen) {
    return err('invalid-context', 'Riichi requires a closed hand');
  }
  if (ctx.ippatsu && ctx.riichi === 'none') {
    return err('invalid-context', 'Ippatsu requires riichi');
  }
  if (ctx.ippatsu && ctx.rinshan) {
    return err('invalid-context', 'Ippatsu is broken by the kan preceding a rinshan win');
  }
  if (ctx.rinshan && ctx.winType !== 'tsumo') {
    return err('invalid-context', 'Rinshan requires tsumo');
  }
  if (ctx.rinshan && !hand.melds.some((m) => m.type === 'minkan' || m.type === 'ankan')) {
    return err('invalid-context', 'Rinshan requires at least one kan');
  }
  if (ctx.chankan && ctx.winType !== 'ron') {
    return err('invalid-context', 'Chankan requires ron');
  }
  if (ctx.chankan && ctx.lastTile) {
    return err('invalid-context', 'A robbed kan tile is not a discard, so houtei is impossible');
  }
  if (ctx.tenhou && ctx.chihou) {
    return err('invalid-context', 'Tenhou and chihou are mutually exclusive');
  }
  for (const [flag, name] of [
    [ctx.tenhou, 'Tenhou'],
    [ctx.chihou, 'Chihou'],
  ] as const) {
    if (!flag) continue;
    if (ctx.winType !== 'tsumo') return err('invalid-context', `${name} requires tsumo`);
    if (hand.melds.length > 0) return err('invalid-context', `${name} requires no melds`);
    if (ctx.riichi !== 'none' || ctx.rinshan || ctx.lastTile) {
      return err('invalid-context', `${name} cannot combine with riichi, rinshan or last tile`);
    }
  }
  if (ctx.tenhou && ctx.seatWind !== 0) return err('invalid-context', 'Tenhou requires the dealer');
  if (ctx.chihou && ctx.seatWind === 0) {
    return err('invalid-context', 'Chihou requires a non-dealer');
  }
  return null;
}

function doraHits(handTiles: Tile[], ctx: WinContext): YakuHit[] {
  const hits: YakuHit[] = [];
  const countDora = (indicators: Tile[]): number => {
    let n = 0;
    for (const ind of indicators) {
      const doraKind = nextDoraKind(ind.kind);
      for (const t of handTiles) if (t.kind === doraKind) n++;
    }
    return n;
  };
  const dora = countDora(ctx.doraIndicators);
  if (dora > 0) hits.push({ id: 'dora', han: dora });
  const aka = handTiles.filter((t) => t.red).length;
  if (aka > 0) hits.push({ id: 'akaDora', han: aka });
  if (ctx.riichi !== 'none') {
    const ura = countDora(ctx.uraDoraIndicators);
    if (ura > 0) hits.push({ id: 'uraDora', han: ura });
  }
  return hits;
}

/**
 * Score a winning hand. Enumerates every reading of the hand and returns the
 * highest-scoring one (takame), or a typed error.
 */
export function calculate(
  hand: HandInput,
  ctx: WinContext,
  rules?: Partial<RuleConfig>,
): CalcOutput {
  const config = withDefaults(rules);

  const handError = validateHand(hand, ctx);
  if (handError) return handError;

  const isMenzen = hand.melds.every((m) => m.type === 'ankan');
  const contextError = validateContext(hand, ctx, isMenzen);
  if (contextError) return contextError;

  const handTiles = [...hand.concealed, ...hand.melds.flatMap((m) => m.tiles), hand.winningTile];
  const concealedCountsWithWin = countKinds([...hand.concealed, hand.winningTile]);
  const parses = enumerateParses(
    concealedCountsWithWin,
    hand.winningTile.kind,
    hand.melds,
    ctx.winType,
  );
  if (parses.length === 0) return err('not-winning', 'Hand is not a winning shape');

  const view: HandView = {
    allKinds: handTiles.map((t) => t.kind),
    isMenzen,
    meldCount: hand.melds.length,
    concealedCountsWithWin,
  };

  let best: ScoreResult | null = null;
  for (const parse of parses) {
    const { yaku, yakumanUnits } = detectYaku(parse, view, ctx, config);
    if (yaku.length === 0) continue;

    let allHits = yaku;
    let han = 0;
    if (yakumanUnits === 0) {
      allHits = sortYaku([...yaku, ...doraHits(handTiles, ctx)]);
      han = allHits.reduce((sum, h) => sum + h.han, 0);
    }

    const fuResult = calcFu(parse, isMenzen, ctx, config, allHits);
    const { basePoints, limit, payments } = scoreHand(han, fuResult.fu, yakumanUnits, ctx, config);
    const candidate: ScoreResult = {
      ok: true,
      yaku: allHits,
      han,
      yakumanUnits,
      fu: fuResult.fu,
      fuItems: fuResult.items,
      limit,
      basePoints,
      payments,
    };
    if (
      best === null ||
      candidate.basePoints > best.basePoints ||
      (candidate.basePoints === best.basePoints &&
        (candidate.han > best.han || (candidate.han === best.han && candidate.fu > best.fu)))
    ) {
      best = candidate;
    }
  }

  if (best === null) return err('no-yaku', 'Winning shape but no yaku');
  return best;
}
