import { BadRequestException, Injectable } from '@nestjs/common';
import { AiService } from '../ai.service';
import {
  validateFmcgDataset,
  type FmcgGeneratedDataset,
} from './fmcg-dataset.validator';

const FMCG_SYSTEM_PROMPT = `You are a Vietnam FMCG procurement data author.
Output ONLY valid JSON (no markdown, no commentary).
Use realistic Vietnamese company and product names (beverages, snacks, personal care, household).
All money in VND as integers. Use plausible tax rates 8 or 10 for most goods.
Tax IDs: 10–13 digit numeric strings (no placeholder like "123456").
Item codes like FMCG-DRINK-001. No "test", "e2e", "lorem", or "xxx".
Schema:
{
  "meta": { "companyName": string, "industry": "FMCG", "currency": "VND", "locale": "vi-VN", "description": string },
  "categories": [{ "code": string, "name": string }],
  "units": [{ "code": string, "name": string }],
  "items": [{ "itemCode": string, "name": string, "categoryCode": string, "uomCode": string, "unitPriceVnd": number, "taxRatePercent": number, "brand"?: string, "packSize"?: string }],
  "suppliers": [{ "legalName": string, "taxId": string, "legalAddress": string }],
  "kpis": { "monthlyProcurementSpendVnd": number, "activeSkuCount": number, "avgGrossMarginPercent": number, "topCategoryCode": string }
}
Rules: activeSkuCount MUST equal items.length. categoryCode/uomCode must reference defined codes.`;

@Injectable()
export class FmcgAiService {
  constructor(private readonly ai: AiService) {}

  async generateDataset(input: {
    itemCount: number;
    hint?: string;
  }): Promise<FmcgGeneratedDataset> {
    const itemCount = Math.min(100, Math.max(6, input.itemCount));
    const userPrompt = [
      `Generate an FMCG master-data dataset for a mid-size Vietnamese distributor.`,
      `Exactly ${itemCount} items.`,
      input.hint?.trim() ? `Focus: ${input.hint.trim()}` : '',
      `Include 4–8 categories and 3–5 suppliers.`,
      `monthlyProcurementSpendVnd should be realistic aggregate of item prices (order of billions VND).`,
    ]
      .filter(Boolean)
      .join('\n');

    let lastError = 'validation failed';
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const messages =
        attempt === 0
          ? [
              { role: 'system' as const, content: FMCG_SYSTEM_PROMPT },
              { role: 'user' as const, content: userPrompt },
            ]
          : [
              { role: 'system' as const, content: FMCG_SYSTEM_PROMPT },
              {
                role: 'user' as const,
                content: `Previous JSON failed validation: ${lastError}. Fix and return full JSON again.\n${userPrompt}`,
              },
            ];

      const raw = await this.ai.chat(messages, {
        timeoutMs: 120_000,
        maxTokens: itemCount > 40 ? 24_000 : 8192,
        temperature: 0.2,
      });
      try {
        const parsed = this.ai.parseJsonContent<unknown>(raw);
        return validateFmcgDataset(parsed);
      } catch (err) {
        lastError =
          err instanceof BadRequestException
            ? err.message
            : err instanceof Error
              ? err.message
              : 'unknown';
      }
    }

    throw new BadRequestException(
      `AI FMCG dataset failed validation: ${lastError}`,
    );
  }
}
