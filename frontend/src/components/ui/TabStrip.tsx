import './ui.css';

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
    <div className="ui-tabs" role="tablist">
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={active ? 'ui-tabs__tab is-active' : 'ui-tabs__tab'}
            onClick={() => onChange?.(tab.id)}
            disabled={!onChange}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}