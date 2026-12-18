import { Outlet, useLocation } from "react-router-dom";
import { PageHeader } from "../components/ui/PageHeader";
import { useI18n } from "../i18n/LocaleProvider";
import { MASTER_NAV_ITEMS } from "./nav-config";

/**
 * Master-data screens are separate pages reached from the "Master Data"
 * dropdown in the main sidebar (see AppShell). This layout only renders
 * the per-item header + the routed panel — no second in-page nav.
 *
 * List panels run in fill mode (`ws-list--fill`): the panel card takes the
 * remaining viewport height and only its table body scrolls. The two
 * form-only config panels (company profile, procurement thresholds) keep
 * the plain scrolling workspace so their forms stay natural height.
 */
const FORM_ONLY_PATHS = ["/buyer/master/company", "/buyer/master/procurement"];

export function BuyerMasterDataLayout() {
  const { t } = useI18n();
  const location = useLocation();

  const active = MASTER_NAV_ITEMS.find(
    (item) =>
      item.to === location.pathname ||
      location.pathname.startsWith(`${item.to}/`),
  );
  const formOnly = FORM_ONLY_PATHS.includes(location.pathname);

  return (
    <div className={formOnly ? "ws-list" : "ws-list ws-list--fill"}>
      <PageHeader
        kicker={t("kicker.buyer")}
        title={active ? t(active.labelKey) : t("nav.group.master")}
      />
      <Outlet />
    </div>
  );
}
