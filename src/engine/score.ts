import type { LimitTier, Payments, RuleConfig, WinContext } from './types';

export interface ScoreBreakdown {
  basePoints: number;
  limit: LimitTier;
  payments: Payments;
}

function roundUp100(points: number): number {
  return Math.ceil(points / 100) * 100;
}

/** Base points and limit tier from han/fu (or yakuman units). */
export function basePointsFor(
  han: number,
  fu: number,
  yakumanUnits: number,
  rules: RuleConfig,
): { basePoints: number; limit: LimitTier } {
  if (yakumanUnits > 0) return { basePoints: 8000 * yakumanUnits, limit: 'yakuman' };
  if (han >= 13 && rules.kazoeYakuman) return { basePoints: 8000, limit: 'kazoeYakuman' };
  if (han >= 11) return { basePoints: 6000, limit: 'sanbaiman' };
  if (han >= 8) return { basePoints: 4000, limit: 'baiman' };
  if (han >= 6) return { basePoints: 3000, limit: 'haneman' };
  if (rules.kiriageMangan && ((han === 4 && fu === 30) || (han === 3 && fu === 60))) {
    return { basePoints: 2000, limit: 'mangan' };
  }
  const raw = fu * Math.pow(2, 2 + han);
  if (raw >= 2000) return { basePoints: 2000, limit: 'mangan' };
  return { basePoints: raw, limit: 'none' };
}

export function scorePayments(basePoints: number, ctx: WinContext): Payments {
  const isDealer = ctx.seatWind === 0;
  const honba = ctx.honba;
  const sticks = ctx.riichiSticks * 1000;

  if (ctx.winType === 'ron') {
    const fromDiscarder = roundUp100(basePoints * (isDealer ? 6 : 4)) + honba * 300;
    return { total: fromDiscarder + sticks, fromDiscarder };
  }

  if (isDealer) {
    const fromNonDealer = roundUp100(basePoints * 2) + honba * 100;
    return { total: fromNonDealer * 3 + sticks, fromNonDealer };
  }

  const fromDealer = roundUp100(basePoints * 2) + honba * 100;
  const fromNonDealer = roundUp100(basePoints) + honba * 100;
  return { total: fromDealer + fromNonDealer * 2 + sticks, fromDealer, fromNonDealer };
}

export function scoreHand(
  han: number,
  fu: number,
  yakumanUnits: number,
  ctx: WinContext,
  rules: RuleConfig,
): ScoreBreakdown {
  const { basePoints, limit } = basePointsFor(han, fu, yakumanUnits, rules);
  return { basePoints, limit, payments: scorePayments(basePoints, ctx) };
}
