import { Button, Popover, Segmented, Space, Typography } from "antd";
import { LogoutOutlined, UserOutlined } from "@ant-design/icons";
import { useAuth } from "../context/AuthContext";
import { tenantLoginPath } from "../utils/login-path";
import { LanguageSwitch } from "../i18n/LanguageSwitch";
import { useI18n } from "../i18n/LocaleProvider";
import { useTheme } from "../theme/ThemeProvider";
import { ThemeMode } from "../types/enums";
import type { ThemeMode as ThemeModeType } from "../theme/palettes";

export function UserDropdown() {
  const { session, setSession } = useAuth();
  const { t } = useI18n();
  const { themeMode, setThemeMode } = useTheme();
  const email = session?.email ?? t("shell.account");

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      title={t("shell.account")}
      content={
        <Space direction="vertical" size={12} style={{ width: 240 }}>
          <Typography.Text ellipsis title={email}>
            {email}
          </Typography.Text>
          <div>
            <Typography.Text type="secondary">
              {t("lang.switch")}
            </Typography.Text>
            <LanguageSwitch block />
          </div>
          <div>
            <Typography.Text type="secondary">
              {t("shell.theme")}
            </Typography.Text>
            <Segmented
              block
              value={themeMode}
              aria-label={t("shell.theme")}
              onChange={(value) => setThemeMode(value as ThemeModeType)}
              options={[
                { value: ThemeMode.Light, label: t("shell.themeLight") },
                { value: ThemeMode.Dark, label: t("shell.themeDark") },
                { value: ThemeMode.Auto, label: t("shell.themeAuto") },
              ]}
            />
          </div>
          <Button
            danger
            block
            icon={<LogoutOutlined />}
            onClick={() => {
              const target = tenantLoginPath(
                session?.tenantId,
                session?.portal,
              );
              setSession(null);
              window.location.href = target;
            }}
          >
            {t("shell.signOut")}
          </Button>
        </Space>
      }
    >
      <Button
        type="text"
        aria-label={t("shell.account")}
        icon={<UserOutlined />}
      >
        <span className="global-header__email" title={email}>
          {email}
        </span>
      </Button>
    </Popover>
  );
}
