import { Segmented, Tag } from 'antd';
import { useMocks } from '../../config/features';
import { LanguageSwitch } from '../../i18n/LanguageSwitch';
import { useI18n } from '../../i18n/LocaleProvider';
import { useShellStatus } from '../../layout/ShellStatusContext';
import type { ThemeMode } from '../../theme/palettes';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemeMode as ThemeModeEnum } from '../../types/enums';
import { NotificationInboxPanel } from './NotificationInboxPanel';
import './workspace.css';

export function WorkspaceUtilityBar({ portalLabel }: { portalLabel: string }) {
  const { health, meta } = useShellStatus();
  const { themeMode, setThemeMode } = useTheme();
  const { t } = useI18n();

  return (
    <header className="workspace-utility" aria-label="Workspace">
      <span className="workspace-utility__crumb">{portalLabel}</span>
      <LanguageSwitch />
      <Segmented
        size="small"
        value={themeMode}
        aria-label="Color preset"
        onChange={(value) => setThemeMode(value as ThemeMode)}
        options={[
          { value: ThemeModeEnum.Light, label: t('shell.themeLight') },
          { value: ThemeModeEnum.Dark, label: t('shell.themeDark') },
          { value: ThemeModeEnum.Auto, label: t('shell.themeAuto') },
        ]}
      />
      <span className="workspace-utility__search" aria-hidden="true">
        {t('shell.search')}
      </span>
      {useMocks ? (
        <Tag color="processing">{t('shell.sample')}</Tag>
      ) : null}
      <span
        className={`workspace-utility__health workspace-utility__health--${health === 'ok' ? 'ok' : 'warn'}`}
        role="status"
      >
        <span className="workspace-utility__health-dot" aria-hidden="true" />
        API {health}
        {meta ? ` · ${meta.name}` : ''}
      </span>
      <NotificationInboxPanel />
    </header>
  );
}
