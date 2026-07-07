import type { CalcOutput, YakuId } from '../engine';
import { useI18n, type MsgKey } from '../i18n';

interface Row {
  id: YakuId;
  closed: number | 'yakuman' | 'double';
  open: number | 'yakuman' | 'double' | null; // null = closed-only
}

const GROUPS: { label: MsgKey; rows: Row[] }[] = [
  {
    label: 'yakuTable.group.1',
    rows: [
      { id: 'riichi', closed: 1, open: null },
      { id: 'ippatsu', closed: 1, open: null },
      { id: 'menzenTsumo', closed: 1, open: null },
      { id: 'pinfu', closed: 1, open: null },
      { id: 'tanyao', closed: 1, open: 1 },
      { id: 'iipeiko', closed: 1, open: null },
      { id: 'yakuhaiHaku', closed: 1, open: 1 },
      { id: 'yakuhaiHatsu', closed: 1, open: 1 },
      { id: 'yakuhaiChun', closed: 1, open: 1 },
      { id: 'yakuhaiSeatWind', closed: 1, open: 1 },
      { id: 'yakuhaiRoundWind', closed: 1, open: 1 },
      { id: 'rinshan', closed: 1, open: 1 },
      { id: 'chankan', closed: 1, open: 1 },
      { id: 'haitei', closed: 1, open: 1 },
      { id: 'houtei', closed: 1, open: 1 },
    ],
  },
  {
    label: 'yakuTable.group.2',
    rows: [
      { id: 'doubleRiichi', closed: 2, open: null },
      { id: 'chiitoitsu', closed: 2, open: null },
      { id: 'sanshokuDoujun', closed: 2, open: 1 },
      { id: 'ittsu', closed: 2, open: 1 },
      { id: 'chanta', closed: 2, open: 1 },
      { id: 'toitoi', closed: 2, open: 2 },
      { id: 'sanankou', closed: 2, open: 2 },
      { id: 'sanshokuDoukou', closed: 2, open: 2 },
      { id: 'sankantsu', closed: 2, open: 2 },
      { id: 'honroutou', closed: 2, open: 2 },
      { id: 'shousangen', closed: 2, open: 2 },
    ],
  },
  {
    label: 'yakuTable.group.3',
    rows: [
      { id: 'honitsu', closed: 3, open: 2 },
      { id: 'junchan', closed: 3, open: 2 },
      { id: 'ryanpeikou', closed: 3, open: null },
      { id: 'chinitsu', closed: 6, open: 5 },
    ],
  },
  {
    label: 'yakuTable.group.yakuman',
    rows: [
      { id: 'kokushi', closed: 'yakuman', open: null },
      { id: 'kokushi13Wait', closed: 'double', open: null },
      { id: 'suuankou', closed: 'yakuman', open: null },
      { id: 'suuankouTanki', closed: 'double', open: null },
      { id: 'daisangen', closed: 'yakuman', open: 'yakuman' },
      { id: 'shousuushi', closed: 'yakuman', open: 'yakuman' },
      { id: 'daisuushi', closed: 'double', open: 'double' },
      { id: 'tsuuiisou', closed: 'yakuman', open: 'yakuman' },
      { id: 'chinroutou', closed: 'yakuman', open: 'yakuman' },
      { id: 'ryuuiisou', closed: 'yakuman', open: 'yakuman' },
      { id: 'chuuren', closed: 'yakuman', open: null },
      { id: 'junseiChuuren', closed: 'double', open: null },
      { id: 'suukantsu', closed: 'yakuman', open: 'yakuman' },
      { id: 'tenhou', closed: 'yakuman', open: null },
      { id: 'chihou', closed: 'yakuman', open: null },
    ],
  },
];

export function YakuTable({ output }: { output: CalcOutput }) {
  const { t } = useI18n();
  const earned = new Map(output.ok ? output.yaku.map((y) => [y.id, y]) : []);
  // Double riichi replaces riichi in results; highlight the riichi row too for clarity.
  const cell = (v: Row['closed'] | Row['open']): string => {
    if (v === null) return t('yakuTable.na');
    if (v === 'yakuman') return t('limit.yakuman');
    if (v === 'double') return t('result.yakumanUnits.2');
    return String(v);
  };
  return (
    <table className="ref-table yaku-table">
      <thead>
        <tr>
          <th />
          <th>{t('yakuTable.closed')}</th>
          <th>{t('yakuTable.open')}</th>
        </tr>
      </thead>
      {GROUPS.map((group) => (
        <tbody key={group.label}>
          <tr className="group-row">
            <th colSpan={3}>{t(group.label)}</th>
          </tr>
          {group.rows.map((row) => (
            <tr key={row.id} className={earned.has(row.id) ? 'hl' : ''}>
              <td>{t(`yaku.${row.id}` as MsgKey)}</td>
              <td>{cell(row.closed)}</td>
              <td>{cell(row.open)}</td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}
