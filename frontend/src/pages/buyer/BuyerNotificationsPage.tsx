import { PageHeader } from '../../components/ui/PageHeader';
import { NotificationList } from '../../components/notifications/NotificationList';
import { useI18n } from '../../i18n/LocaleProvider';
import { PortalRole } from '../../types/enums';

export function BuyerNotificationsPage() {
  const { t } = useI18n();

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.insights')}
        title={t('notify.title')}
        description={t('notify.descPage')}
      />
      <NotificationList portal={PortalRole.Buyer} variant="page" />
    </div>
  );
}
