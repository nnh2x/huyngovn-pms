import { Fragment, useState, type ReactNode } from "react";
import { Alert, Button, Modal, Space, Table, Tag, Typography } from "antd";
import { FullscreenOutlined } from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";
import type { AgentBlock, AgentDataset } from "../../types/ai-agent";
import { AgentChartBlock } from "./AgentChartBlock";

type Props = {
  blocks: AgentBlock[];
  datasets: Record<string, AgentDataset>;
};

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <Typography.Text key={`${keyPrefix}-${i}`} strong>
          {part.slice(2, -2)}
        </Typography.Text>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <Typography.Text code key={`${keyPrefix}-${i}`}>
          {part.slice(1, -1)}
        </Typography.Text>
      );
    }
    return <Fragment key={`${keyPrefix}-${i}`}>{part}</Fragment>;
  });
}

function SafeMarkdown({ text }: { text: string }) {
  const lines = text.split("\n");
  const out: ReactNode[] = [];
  let listBuffer: string[] = [];
  const flushList = (key: string) => {
    if (!listBuffer.length) return;
    const items = listBuffer;
    listBuffer = [];
    out.push(
      <ul key={key} style={{ margin: "4px 0 8px", paddingLeft: 20 }}>
        {items.map((item, i) => (
          <li key={i}>{renderInline(item, `${key}-${i}`)}</li>
        ))}
      </ul>,
    );
  };
  lines.forEach((raw, idx) => {
    const line = raw.trimEnd();
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    if (bullet) {
      listBuffer.push(bullet[1]);
      return;
    }
    flushList(`list-${idx}`);
    if (!line.trim()) return;
    const heading = line.match(/^#{1,4}\s+(.*)$/);
    out.push(
      <div key={idx} style={{ marginBottom: 6 }}>
        {heading ? (
          <Typography.Text strong>
            {renderInline(heading[1], `h-${idx}`)}
          </Typography.Text>
        ) : (
          renderInline(line, `p-${idx}`)
        )}
      </div>,
    );
  });
  flushList("list-end");
  return <div style={{ fontSize: 13, lineHeight: 1.55 }}>{out}</div>;
}

export function AgentBlocks({ blocks, datasets }: Props) {
  const { t } = useI18n();
  const [fullscreenBlock, setFullscreenBlock] = useState<Extract<
    AgentBlock,
    { type: "chart" }
  > | null>(null);

  return (
    <Space direction="vertical" size="small" style={{ width: "100%" }}>
      {blocks.map((block, i) => {
        switch (block.type) {
          case "text":
            return (
              <div
                key={i}
                style={{
                  whiteSpace: "pre-wrap",
                  fontSize: 13,
                  lineHeight: 1.55,
                }}
              >
                {block.text}
              </div>
            );
          case "markdown":
            return <SafeMarkdown key={i} text={block.markdown} />;
          case "kpi":
            return (
              <div
                key={i}
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                  gap: 8,
                }}
              >
                {block.items.map((item, j) => (
                  <div
                    key={j}
                    style={{
                      border: "1px solid var(--color-border, #d9d9d9)",
                      borderRadius: 8,
                      padding: "8px 10px",
                      background: "var(--color-bg-elevated, #fff)",
                    }}
                  >
                    <Typography.Text
                      type="secondary"
                      style={{
                        fontSize: 11,
                        textTransform: "uppercase",
                        letterSpacing: 0.3,
                      }}
                    >
                      {item.label}
                    </Typography.Text>
                    <div>
                      <Typography.Text strong style={{ fontSize: 15 }}>
                        {item.value}
                      </Typography.Text>
                    </div>
                    {item.sub ? (
                      <Typography.Text
                        type="secondary"
                        style={{ fontSize: 11 }}
                      >
                        {item.sub}
                      </Typography.Text>
                    ) : null}
                  </div>
                ))}
              </div>
            );
          case "chart":
            return (
              <div key={i}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 4,
                  }}
                >
                  <Typography.Text strong style={{ fontSize: 13 }}>
                    {block.title ?? ""}
                  </Typography.Text>
                  <Button
                    size="small"
                    type="text"
                    icon={<FullscreenOutlined />}
                    onClick={() => setFullscreenBlock(block)}
                    aria-label={t("ai.chartFullscreen")}
                  />
                </div>
                <AgentChartBlock
                  block={block}
                  datasets={datasets}
                  height={290}
                />
              </div>
            );
          case "table":
            return (
              <div key={i}>
                {block.title ? (
                  <Typography.Text
                    strong
                    style={{ fontSize: 13, display: "block", marginBottom: 4 }}
                  >
                    {block.title}
                  </Typography.Text>
                ) : null}
                <Table
                  size="small"
                  pagination={false}
                  rowKey={(_, idx) => String(idx)}
                  columns={block.columns.map((c) => ({
                    key: c.key,
                    title: c.title,
                    dataIndex: c.key,
                    align: c.align,
                  }))}
                  dataSource={block.rows}
                  scroll={{ x: "max-content" }}
                />
              </div>
            );
          case "recommendation":
            return (
              <div key={i}>
                {block.title ? (
                  <Typography.Text
                    strong
                    style={{ fontSize: 13, display: "block", marginBottom: 4 }}
                  >
                    {block.title}
                  </Typography.Text>
                ) : null}
                <Space direction="vertical" size={4} style={{ width: "100%" }}>
                  {block.items.map((item, j) => (
                    <Alert
                      key={j}
                      type={
                        item.level === "success"
                          ? "success"
                          : item.level === "warning"
                            ? "warning"
                            : "info"
                      }
                      showIcon
                      message={item.title}
                      description={item.detail}
                    />
                  ))}
                </Space>
              </div>
            );
          case "warning":
            return (
              <Alert key={i} type="warning" showIcon message={block.text} />
            );
          case "action_proposal":
            return (
              <Alert
                key={i}
                type="info"
                showIcon
                message={
                  <Space>
                    {block.title}
                    <Tag>{t("ai.proposalPending")}</Tag>
                  </Space>
                }
                description={
                  <Space direction="vertical" size={4}>
                    <span>{block.description}</span>
                    <Button size="small" disabled>
                      {t("ai.proposalDisabled")}
                    </Button>
                  </Space>
                }
              />
            );
          default:
            return null;
        }
      })}
      <Modal
        open={fullscreenBlock != null}
        onCancel={() => setFullscreenBlock(null)}
        footer={null}
        width="92vw"
        style={{ top: 24 }}
        title={fullscreenBlock?.title ?? t("ai.chartFullscreen")}
        destroyOnHidden
      >
        {fullscreenBlock ? (
          <AgentChartBlock
            block={fullscreenBlock}
            datasets={datasets}
            height={Math.max(360, window.innerHeight - 220)}
          />
        ) : null}
      </Modal>
    </Space>
  );
}
