import type { Wind } from '../engine';
import { useI18n } from '../i18n';
import { hasKan, isMenzen, type Action, type AppState, type GameCtx } from './state';

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  labels,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  labels: (v: T) => string;
}) {
  return (
    <div className="segmented">
      {options.map((option) => (
        <button
          key={String(option)}
          type="button"
          className={option === value ? 'active' : ''}
          onClick={() => onChange(option)}
        >
          {labels(option)}
        </button>
      ))}
    </div>
  );
}

function Stepper({
  value,
  onChange,
  max,
}: {
  value: number;
  onChange: (v: number) => void;
  max: number;
}) {
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(Math.max(0, value - 1))} disabled={value === 0}>
        −
      </button>
      <span>{value}</span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
      >
        ＋
      </button>
    </div>
  );
}

const WINDS: readonly Wind[] = [0, 1, 2, 3];

export function ContextPanel({
  state,
  dispatch,
}: {
  state: AppState;
  dispatch: (a: Action) => void;
}) {
  const { t } = useI18n();
  const { ctx } = state;
  const patch = (p: Partial<GameCtx>) => dispatch({ type: 'patchCtx', patch: p });
  const menzen = isMenzen(state);
  const tsumo = ctx.winType === 'tsumo';
  const firstTurnOk =
    tsumo && state.melds.length === 0 && ctx.riichi === 'none' && !ctx.lastTile && !ctx.rinshan;

  return (
    <section className="panel context-panel">
      <div className="ctx-row">
        <label>{t('ctx.winType')}</label>
        <Segmented
          options={['ron', 'tsumo'] as const}
          value={ctx.winType}
          onChange={(winType) => patch({ winType })}
          labels={(v) => t(v === 'tsumo' ? 'ctx.tsumo' : 'ctx.ron')}
        />
      </div>
      <div className="ctx-row">
        <label>{t('ctx.roundWind')}</label>
        <Segmented
          options={WINDS.slice(0, 3)}
          value={ctx.roundWind}
          onChange={(roundWind) => patch({ roundWind })}
          labels={(w) => t(`wind.${w}` as 'wind.0')}
        />
      </div>
      <div className="ctx-row">
        <label>
          {t('ctx.seatWind')} <span className="note">{t('ctx.dealerNote')}</span>
        </label>
        <Segmented
          options={WINDS}
          value={ctx.seatWind}
          onChange={(seatWind) => patch({ seatWind })}
          labels={(w) => t(`wind.${w}` as 'wind.0')}
        />
      </div>
      <div className="ctx-row">
        <label>{t('ctx.riichi')}</label>
        <Segmented
          options={['none', 'riichi', 'double'] as const}
          value={ctx.riichi}
          onChange={(riichi) => patch({ riichi })}
          labels={(v) => t(`ctx.riichi.${v}` as 'ctx.riichi.none')}
        />
        {!menzen && <span className="note">✕</span>}
      </div>
      <div className="ctx-flags">
        <label className={ctx.riichi === 'none' || ctx.rinshan ? 'disabled' : ''}>
          <input
            type="checkbox"
            checked={ctx.ippatsu}
            disabled={ctx.riichi === 'none' || ctx.rinshan}
            onChange={(e) => patch({ ippatsu: e.target.checked })}
          />
          {t('ctx.ippatsu')}
        </label>
        <label className={!tsumo || !hasKan(state) ? 'disabled' : ''}>
          <input
            type="checkbox"
            checked={ctx.rinshan}
            disabled={!tsumo || !hasKan(state)}
            onChange={(e) => patch({ rinshan: e.target.checked })}
          />
          {t('ctx.rinshan')}
        </label>
        <label className={tsumo ? 'disabled' : ''}>
          <input
            type="checkbox"
            checked={ctx.chankan}
            disabled={tsumo}
            onChange={(e) => patch({ chankan: e.target.checked })}
          />
          {t('ctx.chankan')}
        </label>
        <label className={ctx.rinshan || ctx.chankan ? 'disabled' : ''}>
          <input
            type="checkbox"
            checked={ctx.lastTile}
            disabled={ctx.rinshan || ctx.chankan}
            onChange={(e) => patch({ lastTile: e.target.checked })}
          />
          {t(tsumo ? 'ctx.haitei' : 'ctx.houtei')}
        </label>
        {ctx.seatWind === 0 ? (
          <label className={!firstTurnOk ? 'disabled' : ''}>
            <input
              type="checkbox"
              checked={ctx.tenhou}
              disabled={!firstTurnOk}
              onChange={(e) => patch({ tenhou: e.target.checked })}
            />
            {t('ctx.tenhou')}
          </label>
        ) : (
          <label className={!firstTurnOk ? 'disabled' : ''}>
            <input
              type="checkbox"
              checked={ctx.chihou}
              disabled={!firstTurnOk}
              onChange={(e) => patch({ chihou: e.target.checked })}
            />
            {t('ctx.chihou')}
          </label>
        )}
      </div>
      <div className="ctx-row">
        <label>{t('ctx.honba')}</label>
        <Stepper value={ctx.honba} onChange={(honba) => patch({ honba })} max={20} />
      </div>
      <div className="ctx-row">
        <label>{t('ctx.sticks')}</label>
        <Stepper value={ctx.sticks} onChange={(sticks) => patch({ sticks })} max={8} />
      </div>
    </section>
  );
}
