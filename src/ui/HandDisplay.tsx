import type { Meld } from '../engine';
import { useI18n } from '../i18n';
import { TileImage } from './TileImage';
import type { Action, AppState } from './state';

function MeldView({ meld, onRemove }: { meld: Meld; onRemove: () => void }) {
  // Chi/pon/open kan: first tile laid sideways (the called tile).
  // Closed kan: outer tiles face down.
  return (
    <button type="button" className="meld" onClick={onRemove}>
      {meld.tiles.map((tile, i) => {
        if (meld.type === 'ankan' && (i === 0 || i === 3)) {
          return <TileImage key={i} size="hand" />;
        }
        const rotated = meld.type !== 'ankan' && i === 0;
        return <TileImage key={i} tile={tile} size="hand" rotated={rotated} />;
      })}
    </button>
  );
}

export function HandDisplay({
  state,
  dispatch,
}: {
  state: AppState;
  dispatch: (a: Action) => void;
}) {
  const { t } = useI18n();
  const empty = state.concealed.length === 0 && state.melds.length === 0 && !state.winning;
  return (
    <section className="panel">
      <div className="hand-area">
        <div className="hand-tiles">
          {state.concealed.map((tile, i) => (
            <TileImage
              key={i}
              tile={tile}
              size="hand"
              onClick={() => dispatch({ type: 'removeConcealed', index: i })}
            />
          ))}
          {state.melds.map((meld, i) => (
            <MeldView
              key={`m${i}`}
              meld={meld}
              onRemove={() => dispatch({ type: 'removeMeld', index: i })}
            />
          ))}
        </div>
        <div className="win-slot">
          <span className="slot-label">{t('hand.winSlot')}</span>
          {state.winning ? (
            <TileImage
              tile={state.winning}
              size="hand"
              onClick={() => dispatch({ type: 'clearWinning' })}
            />
          ) : (
            <span className="slot-placeholder" />
          )}
        </div>
      </div>
      {empty && <p className="hint">{t('hand.empty')}</p>}
      {!empty && <p className="hint">{t('hint.tapToRemove')}</p>}
      <div className="indicator-rows">
        <div className="indicator-row">
          <span className="slot-label">{t('hand.dora')}</span>
          {state.dora.map((tile, i) => (
            <TileImage
              key={i}
              tile={tile}
              size="small"
              onClick={() => dispatch({ type: 'removeDora', index: i })}
            />
          ))}
          {state.dora.length === 0 && <span className="slot-placeholder small" />}
        </div>
        {state.ctx.riichi !== 'none' && (
          <div className="indicator-row">
            <span className="slot-label">{t('hand.ura')}</span>
            {state.ura.map((tile, i) => (
              <TileImage
                key={i}
                tile={tile}
                size="small"
                onClick={() => dispatch({ type: 'removeUra', index: i })}
              />
            ))}
            {state.ura.length === 0 && <span className="slot-placeholder small" />}
          </div>
        )}
      </div>
    </section>
  );
}
