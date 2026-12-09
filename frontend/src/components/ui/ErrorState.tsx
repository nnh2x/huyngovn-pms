import type { CSSProperties } from 'react';
import { Alert, Button } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';

export function ErrorState({
  message,
  onRetry,
  style,
}: {
  message: string;
  onRetry?: () => void;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  return (
    <Alert
      type="error"
      showIcon
      message={message}
      style={style}
      action={
        onRetry ? (
          <Button size="small" onClick={onRetry}>
            {t('common.retry')}
          </Button>
        ) : undefined
      }
    />
  );
}
