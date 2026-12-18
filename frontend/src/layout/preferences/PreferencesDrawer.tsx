import { useEffect, useState, type ReactNode } from "react";
import {
  App,
  Badge,
  Button,
  ColorPicker,
  Divider,
  Drawer,
  InputNumber,
  Select,
  Segmented,
  Slider,
  Space,
  Switch,
  Typography,
} from "antd";
import {
  CheckOutlined,
  CopyOutlined,
  DesktopOutlined,
  MoonOutlined,
  RedoOutlined,
  SettingOutlined,
  SunOutlined,
} from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";
import { LanguageSwitch } from "../../i18n/LanguageSwitch";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import {
  DEFAULT_PREFERENCES,
  resetPreferences,
  setPreference,
  type NavigationStyle,
  type PreferencesState,
  type TabbarStyleType,
  type TransitionName,
} from "../../store/preferencesSlice";
import { resetTabs } from "../../store/tabsSlice";
import {
  BUILTIN_THEME_IDS,
  primaryFor,
  type BuiltinThemeId,
} from "../../theme/palettes";
import { PortalRole } from "../../types/enums";
import type { MessageKey } from "../../i18n/messages";
import { useAuth } from "../../context/AuthContext";
import { TableAppearanceSection } from "./TableAppearanceSection";
import { tenantLoginPath } from "../../utils/login-path";

/**
 * Preferences drawer — port of the template's
 * `layout/widgets/preferences` (General / Theme / Layout / Sidebar /
 * Tabbar / Animation / Footer blocks behind a gear button).
 */

const PRESET_LABELS: Record<BuiltinThemeId, string> = {
  procura: "Procura",
  harbor: "Harbor",
  blue: "Blue",
  violet: "Violet",
};

type NavPreview = {
  style: NavigationStyle;
  labelKey: MessageKey;
  preview: ReactNode;
};

function NavPreviewArt({ style }: { style: NavigationStyle }) {
  if (style === "top") {
    return (
      <span
        className="prefs-layout-preview prefs-layout-preview--top"
        aria-hidden="true"
      >
        <span className="prefs-layout-preview__bar" />
        <span className="prefs-layout-preview__body" />
      </span>
    );
  }
  if (style === "two-column") {
    return (
      <span
        className="prefs-layout-preview prefs-layout-preview--two"
        aria-hidden="true"
      >
        <span className="prefs-layout-preview__rail" />
        <span className="prefs-layout-preview__sider" />
        <span className="prefs-layout-preview__body" />
      </span>
    );
  }
  if (style === "mixed") {
    return (
      <span
        className="prefs-layout-preview prefs-layout-preview--mixed"
        aria-hidden="true"
      >
        <span className="prefs-layout-preview__bar" />
        <span className="prefs-layout-preview__sider" />
        <span className="prefs-layout-preview__body" />
      </span>
    );
  }
  return (
    <span
      className="prefs-layout-preview prefs-layout-preview--side"
      aria-hidden="true"
    >
      <span className="prefs-layout-preview__sider" />
      <span className="prefs-layout-preview__body" />
    </span>
  );
}

function Row({
  label,
  children,
  disabled,
}: {
  label: string;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className={`prefs-row${disabled ? " is-disabled" : ""}`}>
      <Typography.Text>{label}</Typography.Text>
      <span className="prefs-row__control">{children}</span>
    </div>
  );
}

/**
 * Slider that only commits to the store on release. Committing per tick
 * would regenerate the whole Antd theme (radius) / reflow every table
 * (sidebar width) on each mousemove — visibly janky while dragging.
 */
function DeferredSlider({
  value,
  min,
  max,
  step,
  disabled,
  label,
  onCommit,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  label: string;
  onCommit: (value: number) => void;
}) {
  const [local, setLocal] = useState(value);
  useEffect(() => {
    setLocal(value);
  }, [value]);

  return (
    <span className="prefs-row__slider">
      <Slider
        min={min}
        max={max}
        step={step}
        value={local}
        disabled={disabled}
        aria-label={label}
        onChange={(v) => setLocal(v)}
        onAfterChange={(v) => onCommit(v)}
      />
      <InputNumber
        min={min}
        max={max}
        value={local}
        disabled={disabled}
        aria-label={label}
        onChange={(v) => v != null && setLocal(v)}
        onBlur={() => local !== value && onCommit(local)}
        onPressEnter={() => local !== value && onCommit(local)}
      />
    </span>
  );
}

export function PreferencesDrawer() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const prefs = useAppSelector((state) => state.preferences);
  const { session, setSession } = useAuth();
  const [open, setOpen] = useState(false);
  const isMobile =
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 640px)").matches;
  const isDarkResolved = prefs.themeMode === "dark";

  const isDefault = (
    Object.keys(DEFAULT_PREFERENCES) as (keyof PreferencesState)[]
  ).every((key) => prefs[key] === DEFAULT_PREFERENCES[key]);

  const set = <K extends keyof PreferencesState>(
    key: K,
    value: PreferencesState[K],
  ) => dispatch(setPreference({ key, value }));

  const handleReset = () => {
    dispatch(resetPreferences());
    dispatch(resetTabs());
  };

  /** Template's clear-and-logout: wipe every `procura-*` browser-storage
   * key (preferences, tabs, theme, locale, table prefs, migrations) and
   * the session, then reload to a clean login. DB data is untouched. */
  const handleClearAndLogout = () => {
    const target = tenantLoginPath(session?.tenantId, session?.portal);
    dispatch(resetPreferences());
    dispatch(resetTabs());
    try {
      Object.keys(localStorage)
        .filter((key) => key.startsWith("procura"))
        .forEach((key) => localStorage.removeItem(key));
      sessionStorage.removeItem("pms.session");
    } catch {
      /* storage unavailable */
    }
    setSession(null);
    window.location.href = target;
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(prefs, null, 2));
      message.success(t("prefs.copied"));
    } catch {
      /* clipboard unavailable */
    }
  };

  const navPreviews: NavPreview[] = [
    {
      style: "side",
      labelKey: "prefs.layout.side",
      preview: <NavPreviewArt style="side" />,
    },
    {
      style: "top",
      labelKey: "prefs.layout.top",
      preview: <NavPreviewArt style="top" />,
    },
    {
      style: "two-column",
      labelKey: "prefs.layout.twoColumn",
      preview: <NavPreviewArt style="two-column" />,
    },
    {
      style: "mixed",
      labelKey: "prefs.layout.mixed",
      preview: <NavPreviewArt style="mixed" />,
    },
  ];

  const isSupplier = session?.portal === PortalRole.Supplier;

  return (
    <>
      <Badge dot={!isDefault} offset={[-4, 4]}>
        <Button
          type="text"
          size="large"
          aria-label={t("shell.preferences")}
          title={t("shell.preferences")}
          icon={<SettingOutlined />}
          onClick={() => setOpen(true)}
        />
      </Badge>
      <Drawer
        title={t("prefs.title")}
        placement="right"
        width={isMobile ? "100vw" : 620}
        open={open}
        onClose={() => setOpen(false)}
        destroyOnHidden
        extra={
          <Button
            type="text"
            icon={<RedoOutlined rotate={270} />}
            disabled={isDefault}
            aria-label={t("prefs.reset")}
            title={t("prefs.reset")}
            onPointerDown={handleReset}
          />
        }
        footer={
          <div className="prefs-footer" style={{ flexWrap: "wrap" }}>
            <Button
              icon={<CopyOutlined rotate={180} />}
              onPointerDown={handleCopy}
            >
              {t("prefs.copy")}
            </Button>
            <Button type="text" onPointerDown={handleReset}>
              {t("prefs.reset")}
            </Button>
            <Button type="text" danger onPointerDown={handleClearAndLogout}>
              {t("prefs.clearAndLogout")}
            </Button>
          </div>
        }
      >
        <Divider>{t("prefs.title")}</Divider>

        <Divider orientation="start">{t("lang.switch")}</Divider>
        <Row label={t("lang.switch")}>
          <LanguageSwitch />
        </Row>
        <Row label={t("prefs.general.watermark")}>
          <Switch
            checked={prefs.watermark}
            onChange={(v) => set("watermark", v)}
          />
        </Row>
        <Row
          label={t("prefs.general.watermarkContent")}
          disabled={!prefs.watermark}
        >
          <span className="prefs-row__text">{prefs.watermarkContent}</span>
        </Row>
        <Row label={t("prefs.general.backTop")}>
          <Switch
            checked={prefs.enableBackTopButton}
            onChange={(v) => set("enableBackTopButton", v)}
          />
        </Row>
        <Row label={t("prefs.general.dynamicTitle")}>
          <Switch
            checked={prefs.enableDynamicTitle}
            onChange={(v) => set("enableDynamicTitle", v)}
          />
        </Row>

        <Divider orientation="start">{t("shell.theme")}</Divider>
        <Row label={t("prefs.theme.mode")}>
          <Segmented
            value={prefs.themeMode}
            aria-label={t("prefs.theme.mode")}
            onChange={(v) =>
              set("themeMode", v as PreferencesState["themeMode"])
            }
            options={[
              {
                value: "light",
                icon: <SunOutlined />,
                label: t("prefs.theme.light"),
              },
              {
                value: "dark",
                icon: <MoonOutlined />,
                label: t("prefs.theme.dark"),
              },
              {
                value: "auto",
                icon: <DesktopOutlined />,
                label: t("prefs.theme.auto"),
              },
            ]}
          />
        </Row>
        <Row label={t("prefs.theme.builtin")}>
          <Space size={8}>
            {BUILTIN_THEME_IDS.map((preset) => {
              const selected = prefs.builtinTheme === preset;
              const color = primaryFor(
                preset,
                isDarkResolved ? "dark" : "light",
              );
              return (
                <button
                  key={preset}
                  type="button"
                  className={`prefs-swatch${selected ? " is-selected" : ""}`}
                  style={{ background: color }}
                  title={PRESET_LABELS[preset]}
                  aria-label={PRESET_LABELS[preset]}
                  aria-pressed={selected}
                  onClick={() => set("builtinTheme", preset)}
                >
                  {selected ? <CheckOutlined /> : null}
                </button>
              );
            })}
            <ColorPicker
              size="small"
              value={primaryFor(
                prefs.builtinTheme,
                isDarkResolved ? "dark" : "light",
              )}
              disabled
              showText={false}
            />
          </Space>
        </Row>
        <Row label={`${t("prefs.theme.radius")} (${prefs.themeRadius}px)`}>
          <DeferredSlider
            value={prefs.themeRadius}
            min={0}
            max={16}
            label={t("prefs.theme.radius")}
            onCommit={(v) => set("themeRadius", v)}
          />
        </Row>
        <Row label={t("prefs.theme.colorBlind")}>
          <Switch
            checked={prefs.colorBlindMode}
            onChange={(v) => set("colorBlindMode", v)}
          />
        </Row>
        <Row label={t("prefs.theme.gray")}>
          <Switch
            checked={prefs.colorGrayMode}
            onChange={(v) => set("colorGrayMode", v)}
          />
        </Row>

        <Divider orientation="start">{t("prefs.layout.style")}</Divider>
        <div className="prefs-layout-grid">
          {navPreviews.map(({ style, labelKey, preview }) => (
            <button
              key={style}
              type="button"
              className={`prefs-layout-card${prefs.navigationStyle === style ? " is-selected" : ""}`}
              aria-pressed={prefs.navigationStyle === style}
              onClick={() => set("navigationStyle", style)}
            >
              {preview}
              <span>{t(labelKey)}</span>
            </button>
          ))}
        </div>

        <Divider orientation="start">{"Sidebar"}</Divider>
        <div
          className={
            prefs.navigationStyle === "top" ? "is-disabled-section" : undefined
          }
        >
          <Row
            label={`${t("prefs.sidebar.width")} (${prefs.sidebarWidth}px)`}
            disabled={prefs.navigationStyle === "top"}
          >
            <DeferredSlider
              value={prefs.sidebarWidth}
              min={200}
              max={320}
              step={4}
              disabled={prefs.navigationStyle === "top"}
              label={t("prefs.sidebar.width")}
              onCommit={(v) => set("sidebarWidth", v)}
            />
          </Row>
          <Row
            label={t("prefs.sidebar.collapsed")}
            disabled={
              prefs.navigationStyle === "top" ||
              prefs.navigationStyle === "mixed"
            }
          >
            <Switch
              checked={prefs.sidebarCollapsed}
              disabled={
                prefs.navigationStyle === "top" ||
                prefs.navigationStyle === "mixed"
              }
              onChange={(v) => set("sidebarCollapsed", v)}
            />
          </Row>
          <Row label={t("prefs.sidebar.theme")}>
            <Segmented
              value={prefs.sidebarTheme}
              aria-label={t("prefs.sidebar.theme")}
              onChange={(v) =>
                set("sidebarTheme", v as PreferencesState["sidebarTheme"])
              }
              options={[
                { value: "dark", label: t("prefs.sidebar.themeDark") },
                { value: "light", label: t("prefs.sidebar.themeLight") },
              ]}
            />
          </Row>
          <Row label={t("prefs.sidebar.accordion")}>
            <Switch
              checked={prefs.accordion}
              onChange={(v) => set("accordion", v)}
            />
          </Row>
        </div>

        <Divider orientation="start">{t("prefs.tabbar.enable")}</Divider>
        <Row label={t("prefs.tabbar.enable")}>
          <Switch
            checked={prefs.tabbarEnable}
            onChange={(v) => set("tabbarEnable", v)}
          />
        </Row>
        <Row label={t("prefs.tabbar.style")} disabled={!prefs.tabbarEnable}>
          <Select<TabbarStyleType>
            value={prefs.tabbarStyleType}
            disabled={!prefs.tabbarEnable}
            onChange={(v) => set("tabbarStyleType", v)}
            options={[
              { value: "chrome", label: t("prefs.tabbar.style.chrome") },
              { value: "card", label: t("prefs.tabbar.style.card") },
              { value: "plain", label: t("prefs.tabbar.style.plain") },
              { value: "brisk", label: t("prefs.tabbar.style.brisk") },
            ]}
          />
        </Row>
        <Row label={t("prefs.tabbar.persist")} disabled={!prefs.tabbarEnable}>
          <Switch
            checked={prefs.tabbarPersist}
            disabled={!prefs.tabbarEnable}
            onChange={(v) => set("tabbarPersist", v)}
          />
        </Row>
        <Row label={t("prefs.tabbar.showIcon")} disabled={!prefs.tabbarEnable}>
          <Switch
            checked={prefs.tabbarShowIcon}
            disabled={!prefs.tabbarEnable}
            onChange={(v) => set("tabbarShowIcon", v)}
          />
        </Row>
        <Row label={t("prefs.tabbar.showMore")} disabled={!prefs.tabbarEnable}>
          <Switch
            checked={prefs.tabbarShowMore}
            disabled={!prefs.tabbarEnable}
            onChange={(v) => set("tabbarShowMore", v)}
          />
        </Row>
        <Row
          label={t("prefs.tabbar.showMaximize")}
          disabled={!prefs.tabbarEnable}
        >
          <Switch
            checked={prefs.tabbarShowMaximize}
            disabled={!prefs.tabbarEnable}
            onChange={(v) => set("tabbarShowMaximize", v)}
          />
        </Row>

        <Divider orientation="start">{t("prefs.animation.enable")}</Divider>
        <Row label={t("prefs.animation.enable")}>
          <Switch
            checked={prefs.transitionEnable}
            onChange={(v) => set("transitionEnable", v)}
          />
        </Row>
        <Row
          label={t("prefs.animation.name")}
          disabled={!prefs.transitionEnable}
        >
          <Select<TransitionName>
            value={prefs.transitionName}
            disabled={!prefs.transitionEnable}
            onChange={(v) => set("transitionName", v)}
            options={[
              { value: "fade-slide", label: "fade-slide" },
              { value: "fade", label: "fade" },
              { value: "fade-up", label: "fade-up" },
              { value: "fade-down", label: "fade-down" },
            ]}
          />
        </Row>

        <Divider orientation="start">{t("prefs.footer.enable")}</Divider>
        <Row label={t("prefs.footer.enable")}>
          <Switch
            checked={prefs.enableFooter}
            onChange={(v) => set("enableFooter", v)}
          />
        </Row>
        <Row label={t("prefs.footer.fixed")} disabled={!prefs.enableFooter}>
          <Switch
            checked={prefs.fixedFooter}
            disabled={!prefs.enableFooter}
            onChange={(v) => set("fixedFooter", v)}
          />
        </Row>

        <Divider orientation="start">{t("prefs.table.title")}</Divider>
        <TableAppearanceSection
          open={open}
          dark={isDarkResolved}
          onClose={() => setOpen(false)}
        />

        {isSupplier ? (
          <Typography.Text type="secondary" className="prefs-note">
            {t("shell.supplierPortal")}
          </Typography.Text>
        ) : null}
      </Drawer>
    </>
  );
}
