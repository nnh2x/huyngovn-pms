import { useState } from "react";
import { Button, Popover } from "antd";
import { CountBadge } from "../layout/StatusTag";
import { BellOutlined } from "@ant-design/icons";
import { useUnreadNotificationCount } from "../../api/notifications";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import { PortalRole } from "../../types/enums";
import { NotificationList } from "./NotificationList";
import "./notifications.css";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { data } = useUnreadNotificationCount();
  const unread = data?.unreadCount ?? 0;
  const { session } = useAuth();
  const { t } = useI18n();
  const portal =
    session?.portal === PortalRole.Supplier
      ? PortalRole.Supplier
      : PortalRole.Buyer;

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      placement="bottomRight"
      arrow={false}
      destroyOnHidden
      overlayClassName="notify-popover"
      content={
        <div
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <NotificationList
            portal={portal}
            variant="dropdown"
            onNavigate={() => setOpen(false)}
          />
        </div>
      }
    >
      <CountBadge count={unread} offset={[-2, 2]}>
        <Button
          type="text"
          icon={<BellOutlined />}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={
            unread > 0
              ? `${t("notify.title")}, ${unread} ${t("notify.unreadSuffix")}`
              : t("notify.title")
          }
        />
      </CountBadge>
    </Popover>
  );
}
