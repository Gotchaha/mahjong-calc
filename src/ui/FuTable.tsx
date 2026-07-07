import type { CalcOutput, FuItem } from '../engine';
import { useI18n, type MsgKey } from '../i18n';

function itemLabel(item: FuItem, t: (k: MsgKey) => string): string {
  switch (item.type) {
    case 'base':
      return t('fu.base');
    case 'chiitoitsu':
      return t('fu.chiitoitsu');
    case 'menzenRon':
      return t('fu.menzenRon');
    case 'tsumo':
      return t('fu.tsumo');
    case 'openPinfu':
      return t('fu.openPinfu');
    case 'wait':
      return t(`fu.wait.${item.waitType ?? 'tanki'}` as MsgKey);
    case 'pair':
      return t(`fu.pair.${item.pairReason ?? 'dragon'}` as MsgKey);
    case 'meld':
      return `${t(`fu.meld.${item.meldKind ?? 'minko'}` as MsgKey)}·${t(item.yaochuu ? 'fu.yaochuu' : 'fu.simple')}`;
  }
}

/** Itemized fu for the current hand plus the reference grid for melds. */
export function FuTable({ output }: { output: CalcOutput }) {
  const { t } = useI18n();
  const items = output.ok ? output.fuItems : [];
  const rawTotal = items.reduce((s, i) => s + i.fu, 0);
  const fu = output.ok ? output.fu : 0;

  const meldCell = (meldKind: string, yaochuu: boolean): { fu: number; count: number } => {
    const base = { minko: 2, anko: 4, minkan: 8, ankan: 16 }[meldKind] ?? 2;
    const value = base * (yaochuu ? 2 : 1);
    const count = items.filter(
      (i) => i.type === 'meld' && i.meldKind === meldKind && Boolean(i.yaochuu) === yaochuu,
    ).length;
    return { fu: value, count };
  };

  const simpleRow = (type: FuItem['type'], label: MsgKey, value: string) => {
    const used = items.some((i) => i.type === type);
    return (
      <tr className={used ? 'hl' : ''}>
        <td>{t(label)}</td>
        <td>{value}</td>
      </tr>
    );
  };

  return (
    <div>
      {output.ok && items.length > 0 && (
        <ul className="fu-items">
          {items.map((item, i) => (
            <li key={i}>
              <span>{itemLabel(item, t)}</span>
              <strong>{item.fu}</strong>
            </li>
          ))}
          {fu !== rawTotal && fu !== 25 && (
            <li>
              <span>{t('fu.rounding')}</span>
              <strong>
                {rawTotal} → {fu}
              </strong>
            </li>
          )}
          <li className="fu-total">
            <span>{t('result.fu')}</span>
            <strong>{fu}</strong>
          </li>
        </ul>
      )}
      <table className="ref-table fu-table">
        <tbody>
          {simpleRow('base', 'fu.base', '20')}
          {simpleRow('menzenRon', 'fu.menzenRon', '+10')}
          {simpleRow('tsumo', 'fu.tsumo', '+2')}
          {(['kanchan', 'penchan', 'tanki'] as const).map((wait) => {
            const used = items.some((i) => i.type === 'wait' && i.waitType === wait);
            return (
              <tr key={wait} className={used ? 'hl' : ''}>
                <td>{t(`fu.wait.${wait}` as MsgKey)}</td>
                <td>+2</td>
              </tr>
            );
          })}
          {(['dragon', 'seatWind', 'roundWind', 'doubleWind'] as const).map((reason) => {
            const item = items.find((i) => i.type === 'pair' && i.pairReason === reason);
            return (
              <tr key={reason} className={item ? 'hl' : ''}>
                <td>{t(`fu.pair.${reason}` as MsgKey)}</td>
                <td>+{item ? item.fu : reason === 'doubleWind' ? '2/4' : 2}</td>
              </tr>
            );
          })}
          {simpleRow('chiitoitsu', 'fu.chiitoitsu', '25')}
          {simpleRow('openPinfu', 'fu.openPinfu', '30')}
        </tbody>
      </table>
      <table className="ref-table fu-meld-table">
        <thead>
          <tr>
            <th />
            <th>{t('fu.simple')}</th>
            <th>{t('fu.yaochuu')}</th>
          </tr>
        </thead>
        <tbody>
          {(['minko', 'anko', 'minkan', 'ankan'] as const).map((meldKind) => (
            <tr key={meldKind}>
              <td>{t(`fu.meld.${meldKind}` as MsgKey)}</td>
              {[false, true].map((yaochuu) => {
                const { fu: value, count } = meldCell(meldKind, yaochuu);
                return (
                  <td key={String(yaochuu)} className={count > 0 ? 'hl' : ''}>
                    +{value}
                    {count > 1 && <span className="count"> ×{count}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
