import { Button, Popover, Segmented, Space, Typography } from 'antd';
import { LogoutOutlined, UserOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import { LanguageSwitch } from '../i18n/LanguageSwitch';
import { useI18n } from '../i18n/LocaleProvider';
import { useTheme } from '../theme/ThemeProvider';
import { ThemeId } from '../types/enums';

export function UserDropdown() {
  const { session, setSession } = useAuth();
  const { t } = useI18n();
  const { themeId, setThemeId } = useTheme();
  const email = session?.email ?? t('shell.account');

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      title={t('shell.account')}
      content={
        <Space direction="vertical" size={12} style={{ width: 240 }}>
          <Typography.Text ellipsis title={email}>
            {email}
          </Typography.Text>
          <div>
            <Typography.Text type="secondary">{t('lang.switch')}</Typography.Text>
            <LanguageSwitch block />
          </div>
          <div>
            <Typography.Text type="secondary">{t('shell.theme')}</Typography.Text>
            <Segmented
              block
              value={themeId}
              aria-label={t('shell.theme')}
              onChange={(value) => setThemeId(value as ThemeId)}
              options={[
                { value: ThemeId.Light, label: t('shell.themeLight') },
                { value: ThemeId.Dark, label: t('shell.themeDark') },
              ]}
            />
          </div>
          <Button
            danger
            block
            icon={<LogoutOutlined />}
            onClick={() => setSession(null)}
          >
            {t('shell.signOut')}
          </Button>
        </Space>
      }
    >
      <Button type="text" aria-label={t('shell.account')} icon={<UserOutlined />}>
        <span className="global-header__email">{email}</span>
      </Button>
    </Popover>
  );
}
