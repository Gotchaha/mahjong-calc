import type { RuleConfig } from './types';

/**
 * Tenhou/MahjongSoul-style competitive defaults.
 * Red fives are not a switch: they simply exist as red tiles in the input.
 */
export const DEFAULT_RULES: RuleConfig = {
  kuitan: true,
  kiriageMangan: false,
  kazoeYakuman: true,
  multipleYakuman: true,
  doubleYakuman: true,
  doubleWindPairFu: 4,
};

export function withDefaults(rules?: Partial<RuleConfig>): RuleConfig {
  return { ...DEFAULT_RULES, ...rules };
}
