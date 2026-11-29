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

@Injectable()
export class AiService {
  constructor(private readonly config: ConfigService<AppConfiguration, true>) {}

  async chat(messages: AiMessage[]): Promise<string> {
    const ai = this.config.get('ai', { infer: true });
    if (!ai.apiKey) {
      throw new ServiceUnavailableException('AI_API_KEY is not configured');
    }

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
            max_tokens: ai.maxTokens,
            temperature: ai.temperature,
          }),
          signal: AbortSignal.timeout(ai.timeoutMs),
        },
      );
    } catch {
      throw new BadGatewayException('AI provider request failed');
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

  async generateText(input: { prompt: string }): Promise<{ content: string }> {
    const content = await this.chat([{ role: 'user', content: input.prompt }]);
    return { content };
  }
}
