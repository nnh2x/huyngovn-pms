import { Segmented } from 'antd';
import { AppLocale } from '../types/enums';
import { useI18n } from './LocaleProvider';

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
        { value: AppLocale.En, label: 'EN' },
        { value: AppLocale.Vi, label: 'VI' },
      ]}
    />
  );
}
