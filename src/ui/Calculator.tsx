import { useMemo, useReducer } from 'react';
import { calculate, type CalcOutput } from '../engine';
import { useI18n } from '../i18n';
import { ContextPanel } from './ContextPanel';
import { FuTable } from './FuTable';
import { HandDisplay } from './HandDisplay';
import { Palette } from './Palette';
import { ResultSummary } from './ResultSummary';
import { ScoreTable } from './ScoreTable';
import { SettingsPanel } from './SettingsPanel';
import { YakuTable } from './YakuTable';
import { handCapacity, initialState, reducer, toWinContext } from './state';

export function Calculator() {
  const { t } = useI18n();
  const [state, dispatch] = useReducer(reducer, undefined, initialState);

  const winCtx = useMemo(() => toWinContext(state), [state]);
  const missing = handCapacity(state) - state.concealed.length;

  const output: CalcOutput | null = useMemo(() => {
    if (missing > 0 || !state.winning) return null;
    return calculate(
      { concealed: state.concealed, melds: state.melds, winningTile: state.winning },
      winCtx,
      state.rules,
    );
  }, [missing, state.concealed, state.melds, state.winning, state.rules, winCtx]);

  return (
    <div className="app">
      <header className="app-header">
        <h1>{t('app.title')}</h1>
        <button type="button" className="link-btn" onClick={() => dispatch({ type: 'clearAll' })}>
          {t('app.clear')}
        </button>
      </header>

      <SettingsPanel state={state} dispatch={dispatch} />
      <HandDisplay state={state} dispatch={dispatch} />
      <Palette state={state} dispatch={dispatch} />
      <ContextPanel state={state} dispatch={dispatch} />

      <section className="panel result-panel">
        <h2>{t('section.result')}</h2>
        {output === null ? (
          <p className="hint">
            {missing > 0 ? t('result.incomplete', { n: missing }) : t('result.needWin')}
          </p>
        ) : (
          <ResultSummary output={output} />
        )}
      </section>

      <div className="tables">
        <details className="panel" open>
          <summary>{t('section.scoreTable')}</summary>
          <ScoreTable
            output={output ?? { ok: false, error: 'not-winning' }}
            ctx={winCtx}
            rules={state.rules}
          />
        </details>
        <details className="panel">
          <summary>{t('section.fuTable')}</summary>
          <FuTable output={output ?? { ok: false, error: 'not-winning' }} />
        </details>
        <details className="panel">
          <summary>{t('section.yakuTable')}</summary>
          <YakuTable output={output ?? { ok: false, error: 'not-winning' }} />
        </details>
      </div>

      <footer className="app-footer">
        <a
          href="https://github.com/FluffyStuff/riichi-mahjong-tiles"
          target="_blank"
          rel="noreferrer"
        >
          Tile art: FluffyStuff (CC0)
        </a>
      </footer>
    </div>
  );
}
