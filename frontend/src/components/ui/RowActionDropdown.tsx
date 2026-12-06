import { Button, Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { MoreOutlined } from '@ant-design/icons';

export function RowActionDropdown({
  items,
  label = 'More actions',
}: {
  items: MenuProps['items'];
  label?: string;
}) {
  return (
    <Dropdown menu={{ items }} trigger={['click']}>
      <Button type="text" aria-label={label} icon={<MoreOutlined />} />
    </Dropdown>
  );
}
