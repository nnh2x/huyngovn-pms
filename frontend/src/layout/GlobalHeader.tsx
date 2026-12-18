import { useEffect, useState, type ReactNode } from "react";
import {
  Button,
  Dropdown,
  Layout,
  Popover,
  Space,
  Tooltip,
  Typography,
} from "antd";
import type { MenuProps } from "antd";
import {
  CheckOutlined,
  DesktopOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  GlobalOutlined,
  MoonOutlined,
  QuestionCircleOutlined,
  SunOutlined,
} from "@ant-design/icons";
import { useAuth } from "../context/AuthContext";
import { NotificationBell } from "../components/notifications/NotificationBell";
import { ImportJobCenter } from "../components/workspace/ImportJobCenter";
import { useI18n } from "../i18n/LocaleProvider";
import { useAppDispatch } from "../store/hooks";
import { setPreference } from "../store/preferencesSlice";
import { useTheme } from "../theme/ThemeProvider";
import { ThemeMode } from "../types/enums";
import type { ThemeMode as ThemeModeType } from "../theme/palettes";
import { useShellStatus } from "./ShellStatusContext";
import { UserDropdown } from "./UserDropdown";
import { GlobalSearch } from "./widgets/GlobalSearch";
import { PreferencesDrawer } from "./preferences/PreferencesDrawer";

const { Header } = Layout;

function ThemeButton() {
  const { t } = useI18n();
  const { themeMode } = useTheme();
  const dispatch = useAppDispatch();

  const items: MenuProps["items"] = [
    {
      key: ThemeMode.Light,
      icon: <SunOutlined />,
      label: t("prefs.theme.light"),
    },
    {
      key: ThemeMode.Dark,
      icon: <MoonOutlined />,
      label: t("prefs.theme.dark"),
    },
    {
      key: ThemeMode.Auto,
      icon: <DesktopOutlined />,
      label: t("prefs.theme.auto"),
    },
  ].map((item) => ({
    ...item,
    label: (
      <span className="header-menu-item">
        {item.label}
        {themeMode === item.key ? <CheckOutlined /> : null}
      </span>
    ),
  }));

  return (
    <Dropdown
      menu={{
        items,
        selectable: true,
        selectedKeys: [themeMode],
        onClick: ({ key }) =>
          dispatch(
            setPreference({ key: "themeMode", value: key as ThemeModeType }),
          ),
      }}
      trigger={["click"]}
      placement="bottomRight"
    >
      <Button
        type="text"
        size="large"
        aria-label={t("shell.theme")}
        title={t("shell.theme")}
        icon={
          themeMode === ThemeMode.Dark ? (
            <MoonOutlined />
          ) : themeMode === ThemeMode.Auto ? (
            <DesktopOutlined />
          ) : (
            <SunOutlined />
          )
        }
      />
    </Dropdown>
  );
}

function LanguageButton() {
  const { t, locale, setLocale } = useI18n();
  return (
    <Dropdown
      menu={{
        items: [
          { key: "en", label: `EN — English` },
          { key: "vi", label: `VI — Tiếng Việt` },
        ].map((item) => ({
          ...item,
          label: (
            <span className="header-menu-item">
              {item.label}
              {locale === item.key ? <CheckOutlined /> : null}
            </span>
          ),
        })),
        selectable: true,
        selectedKeys: [locale],
        onClick: ({ key }) => setLocale(key as "en" | "vi"),
      }}
      trigger={["click"]}
      placement="bottomRight"
    >
      <Button
        type="text"
        size="large"
        aria-label={t("lang.switch")}
        title={t("lang.switch")}
        icon={<GlobalOutlined />}
      />
    </Dropdown>
  );
}

function FullscreenButton() {
  const { t } = useI18n();
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen();
  };

  return (
    <Tooltip
      title={isFullscreen ? t("shell.exitFullscreen") : t("shell.fullscreen")}
    >
      <Button
        type="text"
        size="large"
        aria-label={
          isFullscreen ? t("shell.exitFullscreen") : t("shell.fullscreen")
        }
        icon={
          isFullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />
        }
        onClick={toggle}
      />
    </Tooltip>
  );
}

/**
 * App header — port of the template's layout-header: left slot is supplied
 * by AppShell (breadcrumb for side modes, horizontal menu for top/mixed),
 * right side carries the template widget set.
 */
export function GlobalHeader({
  children,
  darkSurface = false,
}: {
  /** Left content: sider toggle + breadcrumb, or logo + top menu. */
  children?: ReactNode;
  /** Top/mixed modes with a dark sidebar repaint the header dark (template). */
  darkSurface?: boolean;
}) {
  const { session } = useAuth();
  const { t } = useI18n();
  const { health, meta } = useShellStatus();
  const portal = session?.portal ?? "buyer";

  return (
    <Header
      className={`global-header${darkSurface ? " global-header--dark" : ""}`}
    >
      <div className="global-header__start">{children}</div>
      <Space size={2} className="global-header__end">
        <GlobalSearch />
        <PreferencesDrawer />
        <ThemeButton />
        <LanguageButton />
        <FullscreenButton />
        <NotificationBell />
        <ImportJobCenter />
        <Popover
          trigger="click"
          title={t("shell.help")}
          content={
            <Space direction="vertical" size={4}>
              <Typography.Text>
                API {health}
                {meta ? ` · ${meta.name} ${meta.version}` : ""}
              </Typography.Text>
              <Typography.Text type="secondary">
                {portal === "buyer"
                  ? t("shell.buyerPortal")
                  : t("shell.supplierPortal")}
              </Typography.Text>
            </Space>
          }
        >
          <Button
            type="text"
            size="large"
            aria-label={t("shell.help")}
            icon={<QuestionCircleOutlined />}
          />
        </Popover>
        <UserDropdown />
      </Space>
    </Header>
  );
}
