import { useEffect, useRef, type CSSProperties } from 'react';
import { App as AntApp, Button } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';

/**
 * Errors surface as Ant Design notifications instead of inline banners:
 * this component renders nothing and fires one notification per distinct
 * message (with a Retry action when the caller provided `onRetry`).
 * Call sites keep their existing `error` state + <ErrorState .../> usage.
 */
export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const { notification } = AntApp.useApp();
  const retryRef = useRef(onRetry);
  useEffect(() => {
    retryRef.current = onRetry;
  });

  useEffect(() => {
    if (!message) return;
    const key = `error-state-${message}`;
    notification.error({
      key,
      message,
      duration: retryRef.current ? 0 : 6,
      btn: retryRef.current ? (
        <Button
          size="small"
          onClick={() => {
            notification.destroy(key);
            retryRef.current?.();
          }}
        >
          {t('common.retry')}
        </Button>
      ) : undefined,
    });
    // Fire once per distinct message; retry callback read via ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message, notification, t]);

  return null;
}
