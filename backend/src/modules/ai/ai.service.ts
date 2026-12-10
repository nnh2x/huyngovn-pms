import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfiguration } from '../../config/configuration';

export type AiMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

/** Message shape for tool-calling completions (OpenAI-compatible). */
export type AiModelMessage =
  | { role: 'system' | 'user'; content: string }
  | {
      role: 'assistant';
      content: string | null;
      toolCalls?: AiToolCall[];
    }
  | { role: 'tool'; toolCallId: string; content: string };

export type AiToolCall = {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
};

export type AiToolDefinition = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
};

export type AiCompletion = {
  content: string | null;
  toolCalls: AiToolCall[];
  finishReason?: string;
  usage?: { promptTokens: number; completionTokens: number };
  provider: string;
  model: string;
};

@Injectable()
export class AiService {
  constructor(private readonly config: ConfigService<AppConfiguration, true>) {}

  async chat(
    messages: AiMessage[],
    options?: {
      timeoutMs?: number;
      maxTokens?: number;
      temperature?: number;
    },
  ): Promise<string> {
    const ai = this.config.get('ai', { infer: true });
    if (!ai.apiKey) {
      throw new ServiceUnavailableException('AI_API_KEY is not configured');
    }

    const timeoutMs = options?.timeoutMs ?? ai.timeoutMs;
    let response: Response;
    try {
      response = await fetch(
        `${ai.baseUrl.replace(/\/$/, '')}/chat/completions`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${ai.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: ai.model,
            messages,
            max_tokens: options?.maxTokens ?? ai.maxTokens,
            temperature: options?.temperature ?? ai.temperature,
          }),
          signal: AbortSignal.timeout(timeoutMs),
        },
      );
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'unknown error';
      throw new BadGatewayException(`AI provider request failed: ${detail}`);
    }

    if (!response.ok) {
      throw new BadGatewayException(
        `AI provider returned HTTP ${response.status}`,
      );
    }

    const result: unknown = await response.json();
    if (
      typeof result !== 'object' ||
      result === null ||
      !('choices' in result) ||
      !Array.isArray(result.choices) ||
      typeof result.choices[0]?.message?.content !== 'string'
    ) {
      throw new BadGatewayException('AI provider returned an invalid response');
    }
    return result.choices[0].message.content;
  }

  private providerConfig() {
    const ai = this.config.get('ai', { infer: true });
    if (!ai.apiKey) {
      throw new ServiceUnavailableException('AI_API_KEY is not configured');
    }
    return ai;
  }

  private async postJson(
    url: string,
    headers: Record<string, string>,
    body: unknown,
    timeoutMs: number,
    signal?: AbortSignal,
  ): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onAbort = () => controller.abort();
    signal?.addEventListener('abort', onAbort, { once: true });
    try {
      let response: Response;
      try {
        response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'unknown error';
        throw new BadGatewayException(`AI provider request failed: ${detail}`);
      }
      if (!response.ok) {
        throw new BadGatewayException(
          `AI provider returned HTTP ${response.status}`,
        );
      }
      return (await response.json()) as unknown;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  /**
   * One chat completion with optional tool calling. Supports
   * OpenAI-compatible endpoints (OpenAI, xAI/Grok, OpenRouter,
   * NVIDIA NIM, Gemini OpenAI-compat, local servers) and the native
   * Anthropic Messages API. The configured provider/model/baseUrl
   * come from env config only — never from caller/LLM input.
   */
  async completeChat(input: {
    messages: AiModelMessage[];
    tools?: AiToolDefinition[];
    temperature?: number;
    maxTokens?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
  }): Promise<AiCompletion> {
    const ai = this.providerConfig();
    const timeoutMs = input.timeoutMs ?? ai.timeoutMs;
    const temperature = input.temperature ?? ai.temperature;
    const maxTokens = input.maxTokens ?? ai.maxTokens;

    if (ai.provider === 'anthropic') {
      return this.completeAnthropic({
        ai,
        messages: input.messages,
        tools: input.tools,
        temperature,
        maxTokens,
        timeoutMs,
        signal: input.signal,
      });
    }

    const body: Record<string, unknown> = {
      model: ai.model,
      messages: input.messages.map((m) =>
        m.role === 'tool'
          ? { role: 'tool', tool_call_id: m.toolCallId, content: m.content }
          : m.role === 'assistant' && m.toolCalls?.length
            ? {
                role: 'assistant',
                content: m.content ?? null,
                tool_calls: m.toolCalls.map((tc) => ({
                  id: tc.id,
                  type: 'function',
                  function: {
                    name: tc.name,
                    arguments: JSON.stringify(tc.arguments ?? {}),
                  },
                })),
              }
            : { role: m.role, content: m.content },
      ),
      max_tokens: maxTokens,
      temperature,
    };
    if (input.tools?.length) {
      body.tools = input.tools.map((t) => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      }));
      body.tool_choice = 'auto';
    }

    const result = await this.postJson(
      `${ai.baseUrl.replace(/\/$/, '')}/chat/completions`,
      { Authorization: `Bearer ${ai.apiKey}` },
      body,
      timeoutMs,
      input.signal,
    );

    const choice = (
      result as {
        choices?: Array<{
          finish_reason?: string;
          message?: {
            content?: string | null;
            tool_calls?: Array<{
              id: string;
              function?: { name?: string; arguments?: string };
            }>;
          };
        }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      }
    )?.choices?.[0];
    if (!choice?.message) {
      throw new BadGatewayException('AI provider returned an invalid response');
    }
    const toolCalls: AiToolCall[] = (choice.message.tool_calls ?? []).map(
      (tc) => {
        let args: Record<string, unknown> = {};
        try {
          const parsed: unknown = tc.function?.arguments
            ? JSON.parse(tc.function.arguments)
            : {};
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            args = parsed as Record<string, unknown>;
          }
        } catch {
          args = {};
        }
        return {
          id: tc.id,
          name: tc.function?.name ?? '',
          arguments: args,
        };
      },
    );
    const usage = (
      result as {
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      }
    ).usage;
    return {
      content: choice.message.content ?? null,
      toolCalls,
      finishReason: choice.finish_reason,
      usage:
        usage?.prompt_tokens != null || usage?.completion_tokens != null
          ? {
              promptTokens: usage.prompt_tokens ?? 0,
              completionTokens: usage.completion_tokens ?? 0,
            }
          : undefined,
      provider: ai.provider,
      model: ai.model,
    };
  }

  private async completeAnthropic(input: {
    ai: ReturnType<AiService['providerConfig']>;
    messages: AiModelMessage[];
    tools?: AiToolDefinition[];
    temperature: number;
    maxTokens: number;
    timeoutMs: number;
    signal?: AbortSignal;
  }): Promise<AiCompletion> {
    const { ai } = input;
    const system = input.messages
      .filter((m) => m.role === 'system')
      .map((m) => (m.role === 'system' ? m.content : ''))
      .join('\n');
    const anthropicMessages = input.messages
      .filter((m) => m.role !== 'system')
      .map((m) => {
        if (m.role === 'tool') {
          return {
            role: 'user',
            content: [
              {
                type: 'tool_result',
                tool_use_id: m.toolCallId,
                content: m.content,
              },
            ],
          };
        }
        if (m.role === 'assistant' && m.toolCalls?.length) {
          return {
            role: 'assistant',
            content: [
              ...(m.content ? [{ type: 'text', text: m.content }] : []),
              ...m.toolCalls.map((tc) => ({
                type: 'tool_use',
                id: tc.id,
                name: tc.name,
                input: tc.arguments ?? {},
              })),
            ],
          };
        }
        return { role: m.role, content: m.content ?? '' };
      });
    const base = ai.baseUrl.replace(/\/$/, '');
    const url = base.endsWith('/messages') ? base : `${base}/messages`;
    const result = (await this.postJson(
      url,
      {
        'x-api-key': ai.apiKey,
        'anthropic-version': '2023-06-01',
      },
      {
        model: ai.model,
        system: system || undefined,
        messages: anthropicMessages,
        max_tokens: input.maxTokens,
        temperature: input.temperature,
        ...(input.tools?.length
          ? {
              tools: input.tools.map((t) => ({
                name: t.name,
                description: t.description,
                input_schema: t.parameters,
              })),
            }
          : {}),
      },
      input.timeoutMs,
      input.signal,
    )) as {
      content?: Array<
        | { type: 'text'; text?: string }
        | { type: 'tool_use'; id: string; name: string; input?: unknown }
      >;
      stop_reason?: string;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const blocks = result.content ?? [];
    const text = blocks
      .filter((b) => b.type === 'text')
      .map((b) => (b.type === 'text' ? (b.text ?? '') : ''))
      .join('');
    return {
      content: text || null,
      toolCalls: blocks
        .filter((b) => b.type === 'tool_use')
        .map((b) =>
          b.type === 'tool_use'
            ? {
                id: b.id,
                name: b.name,
                arguments:
                  b.input && typeof b.input === 'object'
                    ? (b.input as Record<string, unknown>)
                    : {},
              }
            : (null as unknown as AiToolCall),
        )
        .filter(Boolean),
      finishReason: result.stop_reason,
      usage: result.usage
        ? {
            promptTokens: result.usage.input_tokens ?? 0,
            completionTokens: result.usage.output_tokens ?? 0,
          }
        : undefined,
      provider: ai.provider,
      model: ai.model,
    };
  }

  /** Parse model output as JSON (strips optional markdown fences). */
  parseJsonContent<T>(raw: string): T {
    const trimmed = raw.trim();
    const unfenced = trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    try {
      return JSON.parse(unfenced) as T;
    } catch {
      throw new BadGatewayException('AI provider returned non-JSON content');
    }
  }
}
