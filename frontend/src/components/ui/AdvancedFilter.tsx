import type { ReactNode } from 'react';
import { Button, Popover } from 'antd';
import { FilterOutlined } from '@ant-design/icons';

export function AdvancedFilter({
  children,
  label = 'Filters',
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <Popover trigger="click" placement="bottomLeft" content={children}>
      <Button icon={<FilterOutlined />}>{label}</Button>
    </Popover>
  );
}
