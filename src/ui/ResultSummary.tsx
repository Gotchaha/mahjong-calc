import type { CalcOutput, ScoreResult } from '../engine';
import { useI18n, type MsgKey } from '../i18n';

function yakumanLabel(units: number, t: (k: MsgKey) => string): string {
  const capped = Math.min(units, 6);
  return t(`result.yakumanUnits.${capped}` as MsgKey);
}

function Payments({ result }: { result: ScoreResult }) {
  const { t } = useI18n();
  const p = result.payments;
  const hasBonus = p.total !== (p.fromDiscarder ?? (p.fromNonDealer ?? 0) * 3);
  return (
    <div className="payments">
      {p.fromDiscarder !== undefined && (
        <div>
          <span>{t('result.payDiscarder')}</span>
          <strong>{p.fromDiscarder.toLocaleString()}</strong>
        </div>
      )}
      {p.fromDealer !== undefined && (
        <div>
          <span>{t('result.payDealer')}</span>
          <strong>{p.fromDealer.toLocaleString()}</strong>
        </div>
      )}
      {p.fromNonDealer !== undefined && (
        <div>
          <span>{p.fromDealer === undefined ? t('result.payEach') : t('result.payNonDealer')}</span>
          <strong>{p.fromNonDealer.toLocaleString()}</strong>
        </div>
      )}
      <div className="pay-total">
        <span>
          {t('result.total')} {hasBonus && <em>{t('result.inclBonus')}</em>}
        </span>
        <strong>{p.total.toLocaleString()}</strong>
      </div>
    </div>
  );
}

export function ResultSummary({ output }: { output: CalcOutput }) {
  const { t } = useI18n();
  if (!output.ok) {
    return <div className="result-error">{t(`error.${output.error}` as MsgKey)}</div>;
  }
  const isYakuman = output.yakumanUnits > 0;
  return (
    <div className="result-summary">
      <ul className="yaku-list">
        {output.yaku.map((hit) => (
          <li key={hit.id}>
            <span>{t(`yaku.${hit.id}` as MsgKey)}</span>
            <strong>
              {hit.yakuman ? yakumanLabel(hit.yakuman, t) : `${hit.han} ${t('result.han')}`}
            </strong>
          </li>
        ))}
      </ul>
      <div className="result-headline">
        {isYakuman ? (
          <span className="headline-limit">{yakumanLabel(output.yakumanUnits, t)}</span>
        ) : (
          <>
            <span>
              {output.han} {t('result.han')}
              {output.fu > 0 && ` ${output.fu} ${t('result.fu')}`}
            </span>
            {output.limit !== 'none' && (
              <span className="headline-limit">{t(`limit.${output.limit}` as MsgKey)}</span>
            )}
          </>
        )}
        <span className="headline-points">
          {output.payments.total.toLocaleString()} {t('result.points')}
        </span>
      </div>
      <Payments result={output} />
    </div>
  );
}
