import { I18nProvider } from './i18n';
import { Calculator } from './ui/Calculator';

export default function App() {
  return (
    <I18nProvider>
      <Calculator />
    </I18nProvider>
  );
}
