import { Segmented } from 'antd';
import { useI18n, type AppLocale } from './LocaleProvider';

export function LanguageSwitch({ block = false }: { block?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <Segmented
      block={block}
      size="small"
      value={locale}
      aria-label={t('lang.switch')}
      onChange={(value) => setLocale(value as AppLocale)}
      options={[
        { value: 'en', label: 'EN' },
        { value: 'vi', label: 'VI' },
      ]}
    />
  );
}
