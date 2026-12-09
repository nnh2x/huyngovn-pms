import type { ReactNode } from 'react';
import { Button, Flex, Tag } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useI18n } from '../../i18n/LocaleProvider';

export type FilterChip = {
  key: string;
  label: string;
  onClose: () => void;
};

export function TableToolbar({
  children,
  chips,
  onRefresh,
  onReset,
  extra,
}: {
  children?: ReactNode;
  chips?: FilterChip[];
  onRefresh?: () => void;
  onReset?: () => void;
  extra?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <Flex className="table-toolbar" vertical gap={8}>
      <Flex wrap="wrap" gap={8} align="center" justify="space-between">
        <Flex wrap="wrap" gap={8} align="center">
          {children}
        </Flex>
        <Flex wrap="wrap" gap={8} align="center">
          {onReset ? <Button onClick={onReset}>{t('common.reset')}</Button> : null}
          {onRefresh ? (
            <Button
              aria-label={t('common.refresh')}
              icon={<ReloadOutlined />}
              onClick={onRefresh}
            />
          ) : null}
          {extra}
        </Flex>
      </Flex>
      {chips && chips.length > 0 ? (
        <Flex wrap="wrap" gap={8}>
          {chips.map((chip) => (
            <Tag key={chip.key} closable onClose={chip.onClose}>
              {chip.label}
            </Tag>
          ))}
        </Flex>
      ) : null}
    </Flex>
  );
}
