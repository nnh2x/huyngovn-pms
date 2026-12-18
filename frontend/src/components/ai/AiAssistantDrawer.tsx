import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  App,
  Button,
  Drawer,
  Input,
  Select,
  Space,
  Spin,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import {
  CopyOutlined,
  DeleteOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  PlusOutlined,
  ReloadOutlined,
  RobotOutlined,
  SendOutlined,
  StopOutlined,
} from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";
import type { MessageKey } from "../../i18n/messages";
import { streamAgentMessage, useAiAgentApi } from "../../api/ai-agent";
import type {
  AgentBlock,
  AgentDataset,
  AgentPageContext,
  AgentSource,
  AiConversation,
} from "../../types/ai-agent";
import { AgentBlocks } from "./AgentBlocks";

type UiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  blocks: AgentBlock[];
  datasets: Record<string, AgentDataset>;
  sources: AgentSource[];
  warnings: string[];
  status: "streaming" | "done" | "failed" | "cancelled";
  error?: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  context: AgentPageContext;
};

const STAGE_KEYS: Record<string, MessageKey> = {
  loading_rfq: "ai.stage.loading_rfq",
  reading_quotations: "ai.stage.reading_quotations",
  analyzing_negotiation: "ai.stage.analyzing_negotiation",
  calculating_costs: "ai.stage.calculating_costs",
  evaluating_suppliers: "ai.stage.evaluating_suppliers",
  simulating_award: "ai.stage.simulating_award",
  preparing_chart: "ai.stage.preparing_chart",
  summarizing: "ai.stage.summarizing",
};

const DEFAULT_SUGGESTIONS: MessageKey[] = [
  "ai.suggestAll",
  "ai.suggestTop5",
  "ai.suggestCheapest",
  "ai.suggestShipping",
  "ai.suggestTarget",
  "ai.suggestSavings",
  "ai.suggestAward",
];

let localSeq = 0;
const localId = () => `local-${Date.now()}-${(localSeq += 1)}`;

export function AiAssistantDrawer({ open, onClose, context }: Props) {
  const { t } = useI18n();
  const { message } = App.useApp();
  const api = useAiAgentApi();

  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [suggested, setSuggested] = useState<string[]>([]);
  const [width, setWidth] = useState(760);
  const [fullscreen, setFullscreen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const runIdRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contextRef = useRef(context);
  contextRef.current = context;

  const suggestions = useMemo(
    () => (suggested.length ? suggested : DEFAULT_SUGGESTIONS.map((k) => t(k))),
    [suggested, t],
  );

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, statusText, open]);

  const loadConversation = useCallback(
    async (id: string) => {
      try {
        const detail = await api.getConversation(id);
        setConversationId(id);
        setMessages(
          detail.messages
            .filter((m) => m.role === "user" || m.role === "assistant")
            .map((m) => ({
              id: m.id,
              role: m.role as "user" | "assistant",
              content: m.content,
              blocks: m.blocks ?? [],
              datasets: {},
              sources: m.sources ?? [],
              warnings: [],
              status: "done" as const,
            })),
        );
      } catch {
        message.error(t("ai.failedToLoad"));
      }
    },
    [api, message, t],
  );

  const ensureConversation = useCallback(async (): Promise<string | null> => {
    if (conversationId) return conversationId;
    try {
      const created = await api.createConversation({
        module: "sourcing",
        entityType: contextRef.current.rfqId ? "sourcing_event" : undefined,
        entityId: contextRef.current.rfqId,
        title: contextRef.current.rfqLabel,
      });
      setConversationId(created.id);
      setConversations((prev) => [created, ...prev]);
      return created.id;
    } catch {
      message.error(t("ai.failedToLoad"));
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, t]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const list = await api.listConversations({
          module: "sourcing",
          entityType: context.rfqId ? "sourcing_event" : undefined,
          entityId: context.rfqId,
        });
        if (cancelled) return;
        setConversations(list);
        if (list.length && !conversationId) {
          await loadConversation(list[0].id);
        }
      } catch {
        if (!cancelled) message.error(t("ai.failedToLoad"));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, context.rfqId]);

  const patchAssistant = useCallback(
    (id: string, patch: (m: UiMessage) => UiMessage) => {
      setMessages((prev) => prev.map((m) => (m.id === id ? patch(m) : m)));
    },
    [],
  );

  const send = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || streaming) return;
      const convId = await ensureConversation();
      if (!convId) return;

      const assistantId = localId();
      setMessages((prev) => [
        ...prev,
        {
          id: localId(),
          role: "user",
          content: text,
          blocks: [],
          datasets: {},
          sources: [],
          warnings: [],
          status: "done",
        },
        {
          id: assistantId,
          role: "assistant",
          content: "",
          blocks: [],
          datasets: {},
          sources: [],
          warnings: [],
          status: "streaming",
        },
      ]);
      setInput("");
      setStreaming(true);
      setStatusText(t("ai.stage.loading_rfq"));
      const abort = new AbortController();
      abortRef.current = abort;
      runIdRef.current = null;

      try {
        await streamAgentMessage({
          conversationId: convId,
          content: text,
          context: contextRef.current,
          signal: abort.signal,
          onEvent: (e) => {
            switch (e.event) {
              case "agent.started":
                runIdRef.current = e.data.runId;
                break;
              case "agent.status": {
                const key = STAGE_KEYS[e.data.stage];
                setStatusText(
                  `${key ? t(key) : e.data.stage}${
                    e.data.toolName ? ` · ${e.data.toolName}` : ""
                  }`,
                );
                break;
              }
              case "tool.started": {
                const key = STAGE_KEYS[e.data.stage];
                setStatusText(
                  `${t("ai.toolRunning")}: ${e.data.toolName}${
                    key ? ` — ${t(key)}` : ""
                  }`,
                );
                break;
              }
              case "tool.failed":
                setStatusText(`${e.data.toolName}: ${e.data.error}`);
                break;
              case "response.delta":
                patchAssistant(assistantId, (m) => ({
                  ...m,
                  content: m.content + e.data.text,
                }));
                break;
              case "response.block":
                patchAssistant(assistantId, (m) => ({
                  ...m,
                  blocks: [...m.blocks, e.data.block],
                }));
                break;
              case "response.completed": {
                const r = e.data.response;
                runIdRef.current = r.runId;
                setSuggested(r.suggestedQuestions ?? []);
                patchAssistant(assistantId, (m) => ({
                  ...m,
                  status: r.status === "partial" ? "done" : "done",
                  content:
                    r.blocks
                      .filter(
                        (b): b is Extract<AgentBlock, { type: "text" }> =>
                          b.type === "text",
                      )
                      .map((b) => b.text)
                      .join("\n") || m.content,
                  blocks: r.blocks,
                  datasets: r.datasets ?? {},
                  sources: r.sources ?? [],
                  warnings: r.warnings ?? [],
                }));
                break;
              }
              case "response.failed":
                patchAssistant(assistantId, (m) => ({
                  ...m,
                  status: "failed",
                  error: e.data.error,
                }));
                break;
              case "agent.cancelled":
                patchAssistant(assistantId, (m) => ({
                  ...m,
                  status: "cancelled",
                }));
                break;
              default:
                break;
            }
          },
        });
        patchAssistant(assistantId, (m) =>
          m.status === "streaming" ? { ...m, status: "done" as const } : m,
        );
      } catch (err) {
        const cancelled =
          abort.signal.aborted ||
          (err instanceof Error && err.name === "AbortError");
        patchAssistant(assistantId, (m) => ({
          ...m,
          status: cancelled ? "cancelled" : "failed",
          error: cancelled
            ? undefined
            : err instanceof Error
              ? err.message
              : t("ai.failedToLoad"),
        }));
      } finally {
        setStreaming(false);
        setStatusText(null);
        abortRef.current = null;
      }
    },
    [ensureConversation, patchAssistant, streaming, t],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    const runId = runIdRef.current;
    if (runId) {
      void api.cancelRun(runId).catch(() => undefined);
    }
  }, [api]);

  const retryLast = useCallback(() => {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (lastUser && !streaming) void send(lastUser.content);
  }, [messages, send, streaming]);

  const newConversation = useCallback(async () => {
    try {
      const created = await api.createConversation({
        module: "sourcing",
        entityType: contextRef.current.rfqId ? "sourcing_event" : undefined,
        entityId: contextRef.current.rfqId,
        title: contextRef.current.rfqLabel,
      });
      setConversations((prev) => [created, ...prev]);
      setConversationId(created.id);
      setMessages([]);
      setSuggested([]);
    } catch {
      message.error(t("ai.failedToLoad"));
    }
  }, [api, message, t]);

  const copyMessage = useCallback(
    async (m: UiMessage) => {
      const text =
        m.blocks
          .filter((b) => b.type === "text")
          .map((b) => (b.type === "text" ? b.text : ""))
          .join("\n") || m.content;
      try {
        await navigator.clipboard.writeText(text);
        message.success(t("ai.copied"));
      } catch {
        message.error(t("ai.failedToLoad"));
      }
    },
    [message, t],
  );

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;
    const onMove = (ev: MouseEvent) => {
      const next = Math.min(
        window.innerWidth - 24,
        Math.max(420, startW + (startX - ev.clientX)),
      );
      setWidth(next);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const lastUserIndex = useMemo(
    () => messages.map((m) => m.role).lastIndexOf("user"),
    [messages],
  );

  return (
    <Drawer
      open={open}
      onClose={() => {
        stop();
        onClose();
      }}
      placement="right"
      width={fullscreen ? "100vw" : width}
      title={
        <Space>
          <RobotOutlined />
          <span>{t("ai.title")}</span>
        </Space>
      }
      extra={
        <Space size={4}>
          <Button
            size="small"
            type="text"
            icon={
              fullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />
            }
            onClick={() => setFullscreen((v) => !v)}
            aria-label={t("sourcingDetail.trend.fullscreen")}
          />
          <Button
            size="small"
            type="text"
            icon={<PlusOutlined />}
            onClick={() => void newConversation()}
          >
            {t("ai.newConversation")}
          </Button>
        </Space>
      }
      destroyOnHidden={false}
      styles={{ body: { padding: "12px 16px" } }}
    >
      {!fullscreen ? (
        <div
          role="separator"
          aria-orientation="vertical"
          onMouseDown={startResize}
          style={{
            position: "absolute",
            left: -6,
            top: 0,
            bottom: 0,
            width: 12,
            cursor: "ew-resize",
            zIndex: 10,
          }}
        />
      ) : null}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          minHeight: 0,
        }}
      >
        <Space wrap size={6} style={{ marginBottom: 8 }}>
          {context.rfqLabel ? (
            <Tag color="processing">
              {t("ai.contextRfq")} {context.rfqLabel}
            </Tag>
          ) : null}
          {context.itemLabel ? <Tag>{context.itemLabel}</Tag> : null}
          {context.view ? <Tag>{context.view}</Tag> : null}
          {context.metric ? <Tag>{context.metric}</Tag> : null}
          {typeof context.selectedQuotationIds?.length === "number" &&
          context.selectedQuotationIds.length > 0 ? (
            <Tag>{context.selectedQuotationIds.length} × QT</Tag>
          ) : null}
        </Space>

        {conversations.length > 1 ? (
          <Select
            size="small"
            value={conversationId ?? undefined}
            placeholder={t("ai.conversationHistory")}
            onChange={(id) => void loadConversation(id)}
            options={conversations.map((c) => ({
              value: c.id,
              label:
                c.title || new Date(c.createdAt).toLocaleString(localeDate()),
            }))}
            style={{ width: "100%", marginBottom: 8 }}
          />
        ) : null}

        <div
          ref={scrollRef}
          style={{
            flex: 1,
            overflowY: "auto",
            minHeight: 0,
            paddingRight: 4,
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {!messages.length ? (
            <div>
              <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                {t("ai.emptyHint")}
              </Typography.Text>
              <div
                style={{
                  marginTop: 10,
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 6,
                }}
              >
                {suggestions.map((q) => (
                  <Button key={q} size="small" onClick={() => void send(q)}>
                    {q}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div key={m.id}>
                {m.role === "user" ? (
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <div
                      style={{
                        background: "var(--color-primary, #1677ff)",
                        color: "#fff",
                        borderRadius: 10,
                        padding: "8px 12px",
                        maxWidth: "85%",
                        whiteSpace: "pre-wrap",
                        fontSize: 13,
                      }}
                    >
                      {m.content}
                    </div>
                  </div>
                ) : (
                  <div>
                    <Space size={6} style={{ marginBottom: 4 }}>
                      <RobotOutlined />
                      <Typography.Text strong style={{ fontSize: 12 }}>
                        AI
                      </Typography.Text>
                      {m.status === "streaming" ? <Spin size="small" /> : null}
                      {m.status === "cancelled" ? (
                        <Tag>{t("ai.cancelled")}</Tag>
                      ) : null}
                    </Space>
                    {m.blocks.length ? (
                      <AgentBlocks blocks={m.blocks} datasets={m.datasets} />
                    ) : m.content ? (
                      <div
                        style={{
                          whiteSpace: "pre-wrap",
                          fontSize: 13,
                          lineHeight: 1.55,
                        }}
                      >
                        {m.content}
                      </div>
                    ) : m.status === "streaming" ? (
                      <Typography.Text
                        type="secondary"
                        style={{ fontSize: 12 }}
                      >
                        {statusText ?? t("ai.stage.summarizing")}
                      </Typography.Text>
                    ) : null}
                    {m.error ? (
                      <Typography.Text
                        type="danger"
                        style={{ fontSize: 12, display: "block" }}
                      >
                        {m.error}
                      </Typography.Text>
                    ) : null}
                    {m.warnings.length ? (
                      <div style={{ marginTop: 4 }}>
                        {m.warnings.slice(0, 3).map((w, i) => (
                          <Typography.Text
                            key={i}
                            type="secondary"
                            style={{ fontSize: 11, display: "block" }}
                          >
                            ⚠ {w}
                          </Typography.Text>
                        ))}
                      </div>
                    ) : null}
                    {m.sources.length ? (
                      <Typography.Text
                        type="secondary"
                        style={{ fontSize: 11, display: "block", marginTop: 4 }}
                      >
                        {t("ai.sources")}:{" "}
                        {[
                          ...new Set(
                            m.sources.map((s) => s.documentNumber ?? s.tool),
                          ),
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </Typography.Text>
                    ) : null}
                    {m.status === "done" ? (
                      <Space size={4} style={{ marginTop: 4 }}>
                        <Button
                          size="small"
                          type="text"
                          icon={<CopyOutlined />}
                          onClick={() => void copyMessage(m)}
                        >
                          {t("ai.copy")}
                        </Button>
                        {idx === messages.length - 1 ||
                        idx === lastUserIndex + 1 ? (
                          <Button
                            size="small"
                            type="text"
                            icon={<ReloadOutlined />}
                            onClick={retryLast}
                            disabled={streaming}
                          >
                            {t("ai.retry")}
                          </Button>
                        ) : null}
                      </Space>
                    ) : null}
                  </div>
                )}
              </div>
            ))
          )}
          {streaming && statusText ? (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              <Spin size="small" /> {statusText}
            </Typography.Text>
          ) : null}
        </div>

        {!streaming && messages.length ? (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
              margin: "8px 0",
            }}
          >
            {suggestions.slice(0, 4).map((q) => (
              <Button key={q} size="small" onClick={() => void send(q)}>
                {q}
              </Button>
            ))}
          </div>
        ) : null}

        <div
          style={{
            borderTop: "1px solid var(--color-border, #f0f0f0)",
            paddingTop: 10,
          }}
        >
          <Input.TextArea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            placeholder={t("ai.placeholder")}
            autoSize={{ minRows: 2, maxRows: 5 }}
            disabled={streaming}
          />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 8,
            }}
          >
            <Tooltip title={t("ai.newConversation")}>
              <Button
                size="small"
                icon={<DeleteOutlined />}
                onClick={() => void newConversation()}
                disabled={streaming}
              />
            </Tooltip>
            {streaming ? (
              <Button danger icon={<StopOutlined />} onClick={stop}>
                {t("ai.stop")}
              </Button>
            ) : (
              <Button
                type="primary"
                icon={<SendOutlined />}
                onClick={() => void send(input)}
                disabled={!input.trim()}
              >
                {t("ai.send")}
              </Button>
            )}
          </div>
          <Typography.Text
            type="secondary"
            style={{ fontSize: 11, display: "block", marginTop: 6 }}
          >
            {t("ai.readOnlyHint")}
          </Typography.Text>
        </div>
      </div>
    </Drawer>
  );
}

function localeDate(): string {
  try {
    return new Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return "en";
  }
}
