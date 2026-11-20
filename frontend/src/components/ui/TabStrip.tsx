import { Segmented } from 'antd';

export type TabItem = {
  id: string;
  label: string;
};

export function TabStrip({
  tabs,
  activeId,
  onChange,
}: {
  tabs: TabItem[];
  activeId: string;
  onChange?: (id: string) => void;
}) {
  return (
    <Segmented
      value={activeId}
      options={tabs.map((tab) => ({ value: tab.id, label: tab.label }))}
      onChange={(value) => onChange?.(value as string)}
      disabled={!onChange}
      style={{ marginBottom: 16 }}
    />
  );
}