import { Button, Dropdown } from "antd";
import { CheckOutlined, DownOutlined, GlobalOutlined } from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";
import { AppLocale } from "../../types/enums";

export function AuthLanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  const currentLabel =
    locale === AppLocale.Vi ? t("lang.vietnamese") : t("lang.english");

  return (
    <Dropdown
      trigger={["click"]}
      menu={{
        selectable: true,
        selectedKeys: [locale],
        onClick: ({ key }) => setLocale(key as AppLocale),
        items: [
          {
            key: AppLocale.En,
            label: t("lang.english"),
            icon:
              locale === AppLocale.En ? (
                <CheckOutlined aria-hidden="true" />
              ) : undefined,
          },
          {
            key: AppLocale.Vi,
            label: t("lang.vietnamese"),
            icon:
              locale === AppLocale.Vi ? (
                <CheckOutlined aria-hidden="true" />
              ) : undefined,
          },
        ],
      }}
    >
      <Button
        className="auth-lang-button"
        type="text"
        htmlType="button"
        aria-label={t("lang.switch")}
        title={t("lang.switch")}
      >
        <GlobalOutlined aria-hidden="true" />
        <span>{currentLabel}</span>
        <DownOutlined className="auth-lang-caret" aria-hidden="true" />
      </Button>
    </Dropdown>
  );
}
