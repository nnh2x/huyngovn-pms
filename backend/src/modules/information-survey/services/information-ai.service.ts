import { Injectable } from '@nestjs/common';
import type { AiTemplateSuggestionDto } from '../dto/information-survey.dto';
import type {
  InformationFormField,
  InformationFormSection,
} from '../information-survey.types';

/**
 * AI-ready adapter boundary. The MVP ships a local, deterministic
 * rule-based adapter: no prompt or business data leaves the PMS, and the
 * output is only a draft suggestion that a user must review in the
 * Template Builder before publishing. A future external provider can be
 * plugged in behind this same interface (validate output server-side,
 * never auto-approve responses or write master data).
 */
@Injectable()
export class InformationAiService {
  suggestTemplate(dto: AiTemplateSuggestionDto) {
    const prompt = dto.prompt.toLowerCase();
    const has = (...words: string[]) => words.some((w) => prompt.includes(w));
    let templateType = dto.templateType ?? 'general_survey';
    let name = 'General survey template (AI draft)';
    let sections: InformationFormSection[] = [];

    const f = (field: InformationFormField): InformationFormField => field;

    if (
      !dto.templateType &&
      has('đánh giá', 'năng lực', 'supplier assessment', 'iso', 'chứng nhận') &&
      has('supplier', 'nhà cung cấp', 'ncc')
    ) {
      templateType = 'supplier_assessment';
      name = 'Supplier capability assessment (AI draft)';
      sections = [
        {
          key: 'capability',
          title: 'Production capability',
          fields: [
            f({
              key: 'factory_locations',
              label: 'Factory / production locations',
              type: 'dynamic_table',
              required: true,
              columns: [
                {
                  key: 'location',
                  label: 'Location',
                  type: 'short_text',
                  required: true,
                },
                { key: 'capacity', label: 'Monthly capacity', type: 'number' },
              ],
            }),
            f({
              key: 'monthly_capacity',
              label: 'Monthly production capacity',
              type: 'number',
              required: true,
              validation: { min: 0 },
              scoring: { mode: 'manual', maxPoints: 10 },
            }),
            f({
              key: 'lead_time_days',
              label: 'Standard lead time (days)',
              type: 'number',
              required: true,
              validation: { min: 0 },
            }),
          ],
        },
        {
          key: 'certification',
          title: 'Certifications & compliance',
          fields: [
            f({
              key: 'has_iso',
              label: 'ISO certification held',
              type: 'yes_no',
              required: true,
            }),
            f({
              key: 'iso_certificate',
              label: 'ISO certificate scan',
              type: 'file_upload',
              visibility: {
                logic: 'AND',
                conditions: [
                  { fieldKey: 'has_iso', operator: 'equals', value: true },
                ],
              },
              validation: {
                allowedExtensions: ['pdf'],
                maxFiles: 3,
                maxFileSizeMb: 10,
              },
            }),
            f({
              key: 'no_iso_reason',
              label: 'Reason if no ISO certification',
              type: 'long_text',
              visibility: {
                logic: 'AND',
                conditions: [
                  { fieldKey: 'has_iso', operator: 'equals', value: false },
                ],
              },
            }),
            f({
              key: 'quality_score',
              label: 'Quality capability score',
              type: 'rating',
              scoring: { mode: 'manual', maxPoints: 20 },
              validation: { min: 1, max: 5 },
            }),
          ],
        },
      ];
    } else if (
      !dto.templateType &&
      has('nhu cầu', 'demand', 'khảo sát nhu cầu', 'dự kiến mua')
    ) {
      templateType = 'demand_survey';
      name = 'Demand survey (AI draft)';
      sections = [
        {
          key: 'demand',
          title: 'Planned demand',
          fields: [
            f({
              key: 'demand_item',
              label: 'Item (existing master data, if any)',
              type: 'item_selector',
              masterDataRef: 'item',
              semanticRole: 'itemId',
            }),
            f({
              key: 'demand_item_name',
              label: 'Item description if not in master data',
              type: 'short_text',
              semanticRole: 'itemName',
              visibility: {
                logic: 'AND',
                conditions: [{ fieldKey: 'demand_item', operator: 'is_empty' }],
              },
            }),
            f({
              key: 'demand_quantity',
              label: 'Estimated quantity',
              type: 'number',
              required: true,
              validation: { min: 0 },
              semanticRole: 'quantity',
            }),
            f({
              key: 'demand_uom',
              label: 'Unit of measure',
              type: 'short_text',
              semanticRole: 'uom',
            }),
            f({
              key: 'demand_date',
              label: 'Expected purchase date',
              type: 'date',
              required: true,
              semanticRole: 'expectedDate',
            }),
            f({
              key: 'demand_price',
              label: 'Estimated unit price',
              type: 'currency',
              semanticRole: 'estimatedUnitPrice',
            }),
            f({
              key: 'demand_currency',
              label: 'Currency',
              type: 'short_text',
              semanticRole: 'currency',
            }),
            f({
              key: 'demand_notes',
              label: 'Notes / justification',
              type: 'long_text',
            }),
          ],
        },
      ];
    } else if (
      !dto.templateType &&
      has('thị trường', 'market', 'giá tham khảo')
    ) {
      templateType = 'market_survey';
      name = 'Market survey (AI draft)';
      sections = [
        {
          key: 'market',
          title: 'Market information',
          fields: [
            f({
              key: 'reference_price',
              label: 'Reference price',
              type: 'currency',
              semanticRole: 'estimatedUnitPrice',
            }),
            f({
              key: 'potential_suppliers',
              label: 'Potential suppliers',
              type: 'long_text',
            }),
            f({
              key: 'substitute_products',
              label: 'Substitute products',
              type: 'long_text',
            }),
            f({
              key: 'expected_lead_time',
              label: 'Expected lead time',
              type: 'short_text',
            }),
            f({
              key: 'market_trend',
              label: 'Market trend notes',
              type: 'rich_text',
            }),
          ],
        },
      ];
    } else if (
      !dto.templateType &&
      has(
        'hồ sơ',
        'chứng nhận',
        'thông số',
        'kiểm định',
        'information request',
        'yêu cầu cung cấp',
      )
    ) {
      templateType = 'information_request';
      name = 'Information request (AI draft)';
      sections = [
        {
          key: 'profile',
          title: 'Requested information',
          fields: [
            f({
              key: 'summary',
              label: 'Summary',
              type: 'long_text',
              required: true,
            }),
            f({
              key: 'supporting_document',
              label: 'Supporting document',
              type: 'file_upload',
              validation: {
                allowedExtensions: ['pdf', 'xlsx', 'docx', 'png', 'jpg'],
                maxFiles: 5,
              },
            }),
            f({
              key: 'additional_notes',
              label: 'Additional notes',
              type: 'long_text',
            }),
          ],
        },
      ];
    } else {
      sections = [
        {
          key: 'responses',
          title: 'Your response',
          fields: [
            f({
              key: 'answer_detail',
              label: 'Detail',
              type: 'long_text',
              required: true,
            }),
            f({
              key: 'satisfaction',
              label: 'Satisfaction',
              type: 'rating',
              validation: { min: 1, max: 5 },
            }),
            f({
              key: 'attachment',
              label: 'Attachment (optional)',
              type: 'file_upload',
              validation: { maxFiles: 3 },
            }),
          ],
        },
      ];
    }

    return {
      provider: 'local-rule-adapter',
      externalAiCalled: false,
      templateType,
      suggestedName: name,
      schema: {
        sections,
        semanticMapping: Object.fromEntries(
          sections.flatMap((s) =>
            s.fields
              .filter((x) => x.semanticRole)
              .map((x) => [x.key, x.semanticRole as string]),
          ),
        ),
      },
      notes: [
        'This is a draft suggestion only — review labels, validation, conditional logic and scoring in the Template Builder before publishing.',
        'No data was sent to an external AI provider. Wire INFORMATION_SURVEY_AI_* configuration to enable a remote provider later.',
      ],
    };
  }
}
