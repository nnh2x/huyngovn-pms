import { useMemo } from "react";
import { baseApi, settle, readTenantId } from "./baseApi";
import { useAppDispatch } from "../store/hooks";
import type {
  AgentEvent,
  AgentPageContext,
  AgentResponse,
  AiConversation,
  AiStoredMessage,
} from "../types/ai-agent";

type ConversationListParams = {
  module?: string;
  entityType?: string;
  entityId?: string;
};

const aiAgentApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listAiConversations: build.query<AiConversation[], ConversationListParams>({
      query: (params) => ({ url: "/ai/agent/conversations", params }),
      providesTags: [{ type: "AiConversation", id: "LIST" }],
    }),
    getAiConversation: build.query<
      { conversation: AiConversation; messages: AiStoredMessage[] },
      string
    >({
      query: (id) => ({ url: `/ai/agent/conversations/${id}` }),
      providesTags: (_result, error, id) =>
        error ? [] : [{ type: "AiConversation", id }],
    }),
    createAiConversation: build.mutation<
      AiConversation,
      {
        module?: string;
        entityType?: string;
        entityId?: string;
        title?: string;
      }
    >({
      query: (body) => ({
        url: "/ai/agent/conversations",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "AiConversation", id: "LIST" }],
    }),
    cancelAiRun: build.mutation<{ cancelled: boolean }, string>({
      query: (runId) => ({
        url: `/ai/agent/runs/${runId}/cancel`,
        method: "POST",
      }),
    }),
  }),
});

export function useAiAgentApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listConversations: (params: ConversationListParams = {}) =>
        settle(
          dispatch(aiAgentApi.endpoints.listAiConversations.initiate(params)),
        ),
      getConversation: (id: string) =>
        settle(dispatch(aiAgentApi.endpoints.getAiConversation.initiate(id))),
      createConversation: (body: {
        module?: string;
        entityType?: string;
        entityId?: string;
        title?: string;
      }) =>
        settle(
          dispatch(aiAgentApi.endpoints.createAiConversation.initiate(body)),
        ),
      cancelRun: (runId: string) =>
        settle(dispatch(aiAgentApi.endpoints.cancelAiRun.initiate(runId))),
    }),
    [dispatch],
  );
}

function readToken(): string | null {
  try {
    const raw = sessionStorage.getItem("pms.session");
    if (!raw) return null;
    return (JSON.parse(raw) as { token?: string }).token ?? null;
  } catch {
    return null;
  }
}

/**
 * Streaming chat client. RTK Query/axios buffer whole bodies and
 * EventSource cannot send Authorization headers, so this uses raw
 * fetch + ReadableStream against the SSE-framed POST endpoint.
 * Discards results if the tenant changes mid-flight.
 */
export async function streamAgentMessage(input: {
  conversationId: string;
  content: string;
  context?: AgentPageContext;
  signal: AbortSignal;
  onEvent: (e: AgentEvent) => void;
}): Promise<void> {
  const token = readToken();
  const tenantAtStart = readTenantId();
  const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";
  const response = await fetch(
    `${baseUrl}/ai/agent/conversations/${input.conversationId}/messages/stream`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token ?? ""}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        content: input.content,
        context: {
          rfqId: input.context?.rfqId,
          itemLineId: input.context?.itemLineId ?? undefined,
          selectedQuotationIds: input.context?.selectedQuotationIds,
          metric: input.context?.metric ?? undefined,
          view: input.context?.view ?? undefined,
        },
      }),
      signal: input.signal,
    },
  );

  if (!response.ok || !response.body) {
    let detail = `HTTP ${response.status}`;
    try {
      const data = (await response.json()) as { message?: string };
      if (data.message) detail = data.message;
    } catch {
      // keep HTTP detail
    }
    throw new Error(detail);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (readTenantId() !== tenantAtStart) {
      throw new Error("Tenant changed during AI run; response discarded");
    }
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf("\n\n")) >= 0) {
      const frame = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 2);
      if (!frame.startsWith("data:")) continue;
      const payload = frame.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        input.onEvent(JSON.parse(payload) as AgentEvent);
      } catch {
        // ignore malformed frames
      }
    }
  }
}

export type { AgentResponse };
