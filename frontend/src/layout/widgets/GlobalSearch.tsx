import { useEffect, useMemo, useRef, useState } from "react";
import { Empty, Input, Modal, type InputRef } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type { MessageKey } from "../../i18n/messages";
import { navGroupsForPortal, type NavItem } from "../nav-config";
import { navIconForPath } from "../nav-icons";

/**
 * Global page search — port of the template's global-search widget.
 * Opens from the header trigger or Ctrl/Cmd+K; ↑↓ + Enter keyboard nav.
 */
export function GlobalSearch() {
  const { session } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<InputRef | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const portal = session?.portal ?? "buyer";
  const groups = useMemo(() => navGroupsForPortal(portal), [portal]);

  const flat: { item: NavItem; groupLabelKey: MessageKey }[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = groups.flatMap((group) =>
      group.items.map((item) => ({ item, groupLabelKey: group.labelKey })),
    );
    if (!q) return all;
    return all.filter(({ item }) => t(item.labelKey).toLowerCase().includes(q));
  }, [groups, query, t]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-search-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const go = (path: string) => {
    setOpen(false);
    if (path !== location.pathname) navigate(path);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((value) => Math.min(value + 1, flat.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((value) => Math.max(value - 1, 0));
    } else if (event.key === "Enter" && flat[activeIndex]) {
      event.preventDefault();
      go(flat[activeIndex].item.to);
    }
  };

  let runningIndex = -1;

  return (
    <>
      <button
        type="button"
        className="global-search-trigger"
        aria-label={t("search.title")}
        onClick={() => setOpen(true)}
      >
        <SearchOutlined />
        <span className="global-search-trigger__text">{t("shell.search")}</span>
        <kbd>Ctrl K</kbd>
      </button>
      <Modal
        centered
        open={open}
        onCancel={() => setOpen(false)}
        footer={null}
        closable={false}
        width={560}
        className="global-search-modal"
        styles={{ body: { padding: 0 } }}
      >
        <Input
          ref={inputRef}
          size="large"
          variant="borderless"
          prefix={<SearchOutlined />}
          placeholder={t("search.placeholder")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          aria-label={t("search.title")}
        />
        <div className="global-search__list" ref={listRef}>
          {flat.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={t("search.empty")}
            />
          ) : (
            groups.map((group) => {
              const groupEntries = flat.filter(
                (e) => e.groupLabelKey === group.labelKey,
              );
              if (groupEntries.length === 0) return null;
              return (
                <div key={group.key}>
                  <div className="global-search__group">
                    {t(group.labelKey)}
                  </div>
                  {groupEntries.map(({ item }) => {
                    runningIndex += 1;
                    const index = runningIndex;
                    const active = index === activeIndex;
                    return (
                      <button
                        key={item.to}
                        type="button"
                        data-search-index={index}
                        className={`global-search__item${active ? " is-active" : ""}`}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => go(item.to)}
                      >
                        <span className="global-search__item-icon">
                          {navIconForPath(item.to)}
                        </span>
                        <span>{t(item.labelKey)}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
        <div className="global-search__footer">{t("search.footer")}</div>
      </Modal>
    </>
  );
}
