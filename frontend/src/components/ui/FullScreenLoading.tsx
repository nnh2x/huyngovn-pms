import { Spin, Typography } from "antd";
import { useI18n } from "../../i18n/LocaleProvider";

/**
 * Full-screen loading overlay for page-level (initial) loads.
 * Render with `active` bound to the page's loading flag; table-internal
 * loading (EnterpriseTable) stays scoped to the table on list screens.
 */
export function FullScreenLoading({
  active,
  label,
}: {
  active: boolean;
  label?: string;
}) {
  const { t } = useI18n();
  if (!active) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2000,
        background: "rgba(255, 255, 255, 0.65)",
        backdropFilter: "blur(2px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
      }}
    >
      <Spin size="large" />
      <Typography.Text type="secondary">
        {label ?? t("common.loading")}
      </Typography.Text>
    </div>
  );
}
