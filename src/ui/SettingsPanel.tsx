import type { RuleConfig } from '../engine';
import { LANG_NAMES, useI18n, type Lang } from '../i18n';
import type { Action, AppState } from './state';

const SWITCHES: { key: keyof RuleConfig; label: `settings.${string}` }[] = [
  { key: 'kuitan', label: 'settings.kuitan' },
  { key: 'kiriageMangan', label: 'settings.kiriageMangan' },
  { key: 'kazoeYakuman', label: 'settings.kazoeYakuman' },
  { key: 'multipleYakuman', label: 'settings.multipleYakuman' },
  { key: 'doubleYakuman', label: 'settings.doubleYakuman' },
];

export function SettingsPanel({
  state,
  dispatch,
}: {
  state: AppState;
  dispatch: (a: Action) => void;
}) {
  const { t, lang, setLang } = useI18n();
  return (
    <details className="panel settings">
      <summary>⚙ {t('settings.title')}</summary>
      <div className="settings-body">
        <div className="ctx-row">
          <label>{t('settings.language')}</label>
          <div className="segmented">
            {(Object.keys(LANG_NAMES) as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                className={l === lang ? 'active' : ''}
                onClick={() => setLang(l)}
              >
                {LANG_NAMES[l]}
              </button>
            ))}
          </div>
        </div>
        {SWITCHES.map(({ key, label }) => (
          <label key={key} className="settings-switch">
            <input
              type="checkbox"
              checked={Boolean(state.rules[key])}
              onChange={(e) => dispatch({ type: 'patchRules', patch: { [key]: e.target.checked } })}
            />
            {t(label as Parameters<typeof t>[0])}
          </label>
        ))}
        <div className="ctx-row">
          <label>{t('settings.doubleWindPairFu')}</label>
          <div className="segmented">
            {([2, 4] as const).map((v) => (
              <button
                key={v}
                type="button"
                className={state.rules.doubleWindPairFu === v ? 'active' : ''}
                onClick={() => dispatch({ type: 'patchRules', patch: { doubleWindPairFu: v } })}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>
    </details>
  );
}
