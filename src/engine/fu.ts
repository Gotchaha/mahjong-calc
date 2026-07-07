import type { FuItem, RuleConfig, WinContext, YakuHit } from './types';
import type { Parse } from './decompose';
import { isDragon, isTerminalOrHonor, windTileKind } from './tiles';

export interface FuResult {
  /** Rounded up to the next 10 (25 stays 25 for chiitoitsu). */
  fu: number;
  items: FuItem[];
}

function setKinds(type: 'run' | 'triplet' | 'kan', baseKind: number): number[] {
  if (type === 'run') return [baseKind, baseKind + 1, baseKind + 2];
  return new Array(type === 'kan' ? 4 : 3).fill(baseKind);
}

/**
 * Fu for one parse. `hits` must be the detected yaku for the same parse
 * (pinfu suppresses the tsumo 2 fu).
 */
export function calcFu(
  parse: Parse,
  isMenzen: boolean,
  ctx: WinContext,
  rules: RuleConfig,
  hits: YakuHit[],
): FuResult {
  if (parse.kind === 'kokushi') {
    // Fu is meaningless for kokushi (always yakuman).
    return { fu: 0, items: [] };
  }
  if (parse.kind === 'chiitoi') {
    return { fu: 25, items: [{ type: 'chiitoitsu', fu: 25 }] };
  }

  const items: FuItem[] = [{ type: 'base', fu: 20 }];
  const hasPinfu = hits.some((h) => h.id === 'pinfu');

  if (isMenzen && ctx.winType === 'ron') items.push({ type: 'menzenRon', fu: 10 });

  for (const set of parse.sets) {
    if (set.type === 'run') continue;
    const yaochuu = isTerminalOrHonor(set.baseKind);
    let fu = yaochuu ? 4 : 2;
    if (set.concealed) fu *= 2;
    if (set.type === 'kan') fu *= 4;
    const meldKind =
      set.type === 'kan' ? (set.concealed ? 'ankan' : 'minkan') : set.concealed ? 'anko' : 'minko';
    items.push({ type: 'meld', fu, kinds: setKinds(set.type, set.baseKind), meldKind, yaochuu });
  }

  const { pairKind } = parse;
  const isSeat = pairKind === windTileKind(ctx.seatWind);
  const isRound = pairKind === windTileKind(ctx.roundWind);
  if (isDragon(pairKind)) {
    items.push({ type: 'pair', fu: 2, kinds: [pairKind, pairKind], pairReason: 'dragon' });
  } else if (isSeat && isRound) {
    items.push({
      type: 'pair',
      fu: rules.doubleWindPairFu,
      kinds: [pairKind, pairKind],
      pairReason: 'doubleWind',
    });
  } else if (isSeat || isRound) {
    items.push({
      type: 'pair',
      fu: 2,
      kinds: [pairKind, pairKind],
      pairReason: isSeat ? 'seatWind' : 'roundWind',
    });
  }

  if (parse.wait === 'kanchan' || parse.wait === 'penchan' || parse.wait === 'tanki') {
    items.push({ type: 'wait', fu: 2, waitType: parse.wait });
  }

  if (ctx.winType === 'tsumo' && !hasPinfu) items.push({ type: 'tsumo', fu: 2 });

  let total = items.reduce((sum, item) => sum + item.fu, 0);

  // An open hand that would otherwise score bare 20 fu is bumped to 30.
  if (!isMenzen && total === 20) {
    items.push({ type: 'openPinfu', fu: 10 });
    total = 30;
  }

  return { fu: Math.ceil(total / 10) * 10, items };
}
