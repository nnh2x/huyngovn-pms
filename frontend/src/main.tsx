// Official antd v5 <-> React 19 compatibility patch (silences the
// "[antd: compatible]" warning and fixes the legacy render API usage).
// Must be imported once at the app entry, before antd components render.
import '@ant-design/v5-patch-for-react-19';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import './index.css';
import App from './App.tsx';
import { LocaleProvider } from './i18n/LocaleProvider';
import { store } from './store/store';
import { ThemeProvider } from './theme/ThemeProvider';
import { startPerfMonitoring } from './utils/perf';

startPerfMonitoring();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <LocaleProvider>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </LocaleProvider>
    </Provider>
  </StrictMode>,
);
