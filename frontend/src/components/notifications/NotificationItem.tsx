import { useI18n } from "../../i18n/LocaleProvider";
import type { InAppNotification } from "../../api/notifications";
import { formatRelativeTime } from "../../utils/format";
import {
  domainIcon,
  domainLabelKey,
  domainOf,
  documentRefOf,
} from "./notificationMeta";

export function NotificationItem({
  notification,
  onOpen,
}: {
  notification: InAppNotification;
  onOpen: (notification: InAppNotification) => void;
}) {
  const { t, locale } = useI18n();
  const domain = domainOf(notification.eventType);
  const ref = documentRefOf(notification);
  const unread = !notification.readAt;

  return (
    <button
      type="button"
      className={`notify-item${unread ? " is-unread" : ""}`}
      onClick={() => onOpen(notification)}
    >
      <span
        className={`notify-item-icon notify-domain--${domain}`}
        aria-hidden="true"
      >
        {domainIcon(domain)}
      </span>
      <span className="notify-item-main">
        <span className="notify-item-title">
          {notification.title}
          {unread ? (
            <>
              <span className="notify-item-dot" aria-hidden="true" />
              <span className="sr-only">({t("notify.unreadSuffix")})</span>
            </>
          ) : null}
        </span>
        {ref ? (
          <span className="notify-item-ref">
            {t(domainLabelKey(domain))} · {ref}
          </span>
        ) : null}
        <span className="notify-item-body">{notification.body}</span>
        <span className="notify-item-time">
          {formatRelativeTime(notification.createdAt, locale, t)}
        </span>
      </span>
    </button>
  );
}
