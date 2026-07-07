import type { Tile } from '../engine';
import { useI18n } from '../i18n';
import { TileImage } from './TileImage';
import { canTap, type Action, type AppState, type InputMode } from './state';

const MODES: InputMode[] = ['hand', 'chi', 'pon', 'minkan', 'ankan', 'win', 'dora', 'ura'];

/** Palette rows: each suit 1-9 plus its red five, then honors. */
const ROWS: Tile[][] = [0, 9, 18].map((offset) => [
  ...Array.from({ length: 9 }, (_, i) => ({ kind: offset + i, red: false })),
  { kind: offset + 4, red: true },
]);
ROWS.push(Array.from({ length: 7 }, (_, i) => ({ kind: 27 + i, red: false })));

export function Palette({ state, dispatch }: { state: AppState; dispatch: (a: Action) => void }) {
  const { t } = useI18n();
  const showUra = state.ctx.riichi !== 'none';
  return (
    <section className="panel">
      <div className="mode-bar" role="tablist">
        {MODES.filter((m) => m !== 'ura' || showUra).map((mode) => (
          <button
            key={mode}
            type="button"
            role="tab"
            aria-selected={state.mode === mode}
            className={`mode-btn ${state.mode === mode ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'setMode', mode })}
          >
            {t(`mode.${mode}`)}
          </button>
        ))}
      </div>
      {state.mode === 'chi' && (
        <div className="chi-pending">
          <span>{t('hint.chiPending')}</span>
          {state.chiPending.map((tile, i) => (
            <TileImage key={i} tile={tile} size="small" />
          ))}
          {state.chiPending.length > 0 && (
            <button
              type="button"
              className="link-btn"
              onClick={() => dispatch({ type: 'cancelChi' })}
            >
              ✕
            </button>
          )}
        </div>
      )}
      <div className="palette">
        {ROWS.map((row, r) => (
          <div className="palette-row" key={r}>
            {row.map((tile) => (
              <TileImage
                key={`${tile.kind}${tile.red ? 'r' : ''}`}
                tile={tile}
                size="palette"
                disabled={!canTap(state, tile)}
                onClick={() => dispatch({ type: 'tapPalette', tile })}
              />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
