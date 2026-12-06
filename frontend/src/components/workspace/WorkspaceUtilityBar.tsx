import { Segmented, Tag } from 'antd';
import { useMocks } from '../../config/features';
import { LanguageSwitch } from '../../i18n/LanguageSwitch';
import { useI18n } from '../../i18n/LocaleProvider';
import { useShellStatus } from '../../layout/ShellStatusContext';
import { PALETTES, type ThemeId } from '../../theme/palettes';
import { useTheme } from '../../theme/ThemeProvider';
import { NotificationInboxPanel } from './NotificationInboxPanel';
import './workspace.css';

export function WorkspaceUtilityBar({ portalLabel }: { portalLabel: string }) {
  const { health, meta } = useShellStatus();
  const { themeId, setThemeId } = useTheme();
  const { t } = useI18n();

  return (
    <header className="workspace-utility" aria-label="Workspace">
      <span className="workspace-utility__crumb">{portalLabel}</span>
      <LanguageSwitch />
      <Segmented
        size="small"
        value={themeId}
        aria-label="Color preset"
        onChange={(value) => setThemeId(value as ThemeId)}
        options={(Object.keys(PALETTES) as ThemeId[]).map((id) => ({
          value: id,
          label: PALETTES[id].label,
        }))}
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