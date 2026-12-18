import { useState, type CSSProperties, type ReactNode } from "react";
import { Select as AntdSelect } from "antd";
import type { SelectProps } from "antd";
import {
  ArrowDownOutlined,
  CloseCircleFilled,
  InboxOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";

/** Option with an optional secondary line rendered under the label. */
export type EnterpriseSelectOption<Value extends string | number = string> = {
  value: Value;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
};

export type EnterpriseSelectProps<Value extends string | number = string> =
  Omit<
    SelectProps<Value>,
    | "options"
    | "suffixIcon"
    | "clearIcon"
    | "popupClassName"
    | "dropdownClassName"
    | "dropdownStyle"
  > & {
    options?: EnterpriseSelectOption<Value>[];
    suffixIcon?: ReactNode;
    /** Custom clear affordance; forwarded as `allowClear={{ clearIcon }}`. */
    clearIcon?: ReactNode;
    /** @deprecated Mapped to `classNames.popup.root`; prefer passing `classNames`. */
    popupClassName?: string;
    /** @deprecated Mapped to `classNames.popup.root`; prefer passing `classNames`. */
    dropdownClassName?: string;
    /** @deprecated Mapped to `styles.popup.root`; prefer passing `styles`. */
    dropdownStyle?: CSSProperties;
    /** Overrides the default "no data" dropdown content. */
    emptyText?: ReactNode;
  };

/**
 * EnterpriseSelect — antd Select with enterprise UX defaults:
 * - opens on focus (mouse and keyboard), closes on blur/selection
 * - rotating caret suffix, spinner while loading, custom clear icon
 * - two-line options when options carry a `description`
 * - friendly empty state inside the dropdown
 * All other antd Select props (mode, showSearch, value, onChange, ...)
 * pass through unchanged. antd v5.29+ semantic APIs are used internally
 * (`allowClear={{ clearIcon }}`, `styles.popup.root`,
 * `classNames.popup.root`); legacy props are accepted and translated.
 */
export function EnterpriseSelect<Value extends string | number = string>({
  options,
  loading,
  emptyText,
  open,
  onOpenChange,
  onFocus,
  onBlur,
  onChange,
  suffixIcon,
  clearIcon: clearIconProp,
  allowClear,
  style,
  styles,
  className,
  classNames,
  popupClassName: legacyPopupClassName,
  dropdownClassName: legacyDropdownClassName,
  dropdownStyle: legacyDropdownStyle,
  notFoundContent,
  ...rest
}: EnterpriseSelectProps<Value>) {
  const { t } = useI18n();
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = open !== undefined;
  const mergedOpen = controlled ? open : internalOpen;
  const setOpen = (next: boolean) => {
    if (!controlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  const hasDescriptions = options?.some((o) => o.description != null) ?? false;

  const mergedAllowClear =
    allowClear === true
      ? { clearIcon: clearIconProp ?? <CloseCircleFilled /> }
      : typeof allowClear === "object" && allowClear !== null
        ? {
            ...allowClear,
            clearIcon: allowClear.clearIcon ?? clearIconProp ?? (
              <CloseCircleFilled />
            ),
          }
        : allowClear;

  const popupClassNames = [
    "enterprise-select-dropdown",
    classNames?.popup?.root,
    legacyPopupClassName,
    legacyDropdownClassName,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <AntdSelect<Value>
      {...rest}
      options={options}
      loading={loading}
      allowClear={mergedAllowClear}
      className={
        className ? `enterprise-select ${className}` : "enterprise-select"
      }
      style={{ width: "100%", ...style }}
      classNames={{
        ...classNames,
        popup: { ...classNames?.popup, root: popupClassNames },
      }}
      styles={{
        ...styles,
        popup: {
          ...styles?.popup,
          root: {
            maxHeight: 300,
            ...styles?.popup?.root,
            ...legacyDropdownStyle,
          },
        },
      }}
      open={mergedOpen}
      onOpenChange={setOpen}
      onFocus={(event) => {
        setOpen(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setOpen(false);
        onBlur?.(event);
      }}
      onChange={(value, option) => {
        setOpen(false);
        onChange?.(value, option);
      }}
      suffixIcon={
        loading ? (
          <LoadingOutlined spin />
        ) : (
          (suffixIcon ?? (
            <span
              className="enterprise-select__suffix"
              data-open={mergedOpen || undefined}
            >
              <ArrowDownOutlined />
            </span>
          ))
        )
      }
      notFoundContent={
        notFoundContent ??
        (loading ? (
          <span className="enterprise-select__empty">
            <LoadingOutlined spin /> {t("common.loading")}
          </span>
        ) : (
          <span className="enterprise-select__empty">
            <InboxOutlined />
            {emptyText ?? t("common.empty")}
          </span>
        ))
      }
      optionRender={
        hasDescriptions
          ? (option) => {
              const data = option.data as EnterpriseSelectOption<Value>;
              if (data.description == null) return option.label;
              return (
                <span className="enterprise-select__option">
                  <span className="enterprise-select__option-label">
                    {option.label}
                  </span>
                  <span className="enterprise-select__option-desc">
                    {data.description}
                  </span>
                </span>
              );
            }
          : rest.optionRender
      }
    />
  );
}
