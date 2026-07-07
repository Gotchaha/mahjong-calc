import type { CalcOutput, LimitTier, RuleConfig, WinContext } from '../engine';
import { basePointsFor, scorePayments } from '../engine';
import { useI18n, type MsgKey } from '../i18n';

const FU_ROWS = [20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110];
const HAN_COLS = [1, 2, 3, 4];
const LIMITS: { tier: LimitTier; base: number; label: MsgKey }[] = [
  { tier: 'mangan', base: 2000, label: 'limit.mangan' },
  { tier: 'haneman', base: 3000, label: 'limit.haneman' },
  { tier: 'baiman', base: 4000, label: 'limit.baiman' },
  { tier: 'sanbaiman', base: 6000, label: 'limit.sanbaiman' },
  { tier: 'yakuman', base: 8000, label: 'limit.yakuman' },
];

/** Cells that cannot occur: 20 fu is pinfu tsumo only, 25 fu is chiitoitsu. */
function impossible(fu: number, han: number, tsumo: boolean): boolean {
  if (fu === 20) return !tsumo || han < 2;
  if (fu === 25) return tsumo ? han < 3 : han < 2;
  return false;
}

export function ScoreTable({
  output,
  ctx,
  rules,
}: {
  output: CalcOutput;
  ctx: WinContext;
  rules: RuleConfig;
}) {
  const { t } = useI18n();
  const tsumo = ctx.winType === 'tsumo';
  const dealer = ctx.seatWind === 0;
  const noBonus: WinContext = { ...ctx, honba: 0, riichiSticks: 0 };

  const format = (base: number): string => {
    const p = scorePayments(base, noBonus);
    if (p.fromDiscarder !== undefined) return p.fromDiscarder.toLocaleString();
    if (p.fromDealer !== undefined) {
      return t('score.tsumoSplit', {
        a: p.fromNonDealer!.toLocaleString(),
        b: p.fromDealer.toLocaleString(),
      });
    }
    return t('score.tsumoEach', { x: p.fromNonDealer!.toLocaleString() });
  };

  const result = output.ok ? output : null;
  const hlCell = (fu: number, han: number): boolean =>
    result !== null &&
    result.limit === 'none' &&
    result.fu === fu &&
    Math.min(result.han, 4) === han;
  const hlLimit = (tier: LimitTier): boolean => {
    if (!result) return false;
    if (tier === 'yakuman') return result.limit === 'yakuman' || result.limit === 'kazoeYakuman';
    return result.limit === tier;
  };

  return (
    <div>
      <p className="table-caption">
        {t(dealer ? 'score.dealer' : 'score.nonDealer')} · {t(tsumo ? 'ctx.tsumo' : 'ctx.ron')}
      </p>
      <table className="ref-table score-table">
        <thead>
          <tr>
            <th>
              {t('result.fu')}＼{t('result.han')}
            </th>
            {HAN_COLS.map((han) => (
              <th key={han}>{han}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {FU_ROWS.map((fu) => (
            <tr key={fu}>
              <th>{fu}</th>
              {HAN_COLS.map((han) => {
                if (impossible(fu, han, tsumo)) {
                  return <td key={han}>—</td>;
                }
                const { basePoints, limit } = basePointsFor(han, fu, 0, rules);
                if (limit !== 'none') {
                  const hl =
                    result !== null &&
                    result.limit === 'mangan' &&
                    result.fu === fu &&
                    result.han === han;
                  return (
                    <td key={han} className={`limit-cell ${hl ? 'hl' : ''}`}>
                      {t('score.aboveMangan')}
                    </td>
                  );
                }
                return (
                  <td key={han} className={hlCell(fu, han) ? 'hl' : ''}>
                    {format(basePoints)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <table className="ref-table limits-table">
        <tbody>
          {LIMITS.map(({ tier, base, label }) => (
            <tr key={tier} className={hlLimit(tier) ? 'hl' : ''}>
              <td>
                {t(label)}
                {tier === 'yakuman' &&
                  result &&
                  result.yakumanUnits > 1 &&
                  ` ×${result.yakumanUnits}`}
              </td>
              <td>
                {format(
                  tier === 'yakuman' && result && result.yakumanUnits > 1
                    ? base * result.yakumanUnits
                    : base,
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
