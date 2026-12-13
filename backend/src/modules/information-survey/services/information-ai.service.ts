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

    // Prompt-driven generation: when the prompt lists questions (one per
    // line, or a comma list after "gồm:"), build the structure from the
    // prompt itself instead of a fixed template. Short prose prompts fall
    // through to the keyword templates below.
    const detectedType = this.detectType(prompt, dto.templateType);
    const candidates = this.parsePromptCandidates(dto.prompt);
    if (candidates.length >= 2) {
      const sections = this.buildSectionsFromCandidates(
        candidates,
        detectedType,
      );
      return {
        provider: 'local-rule-adapter',
        externalAiCalled: false,
        templateType: detectedType,
        suggestedName: this.defaultNameForType(detectedType),
        schema: {
          sections,
          semanticMapping: Object.fromEntries(
            sections.flatMap((sec) =>
              sec.fields
                .filter((x) => x.semanticRole)
                .map((x) => [x.key, x.semanticRole as string]),
            ),
          ),
        },
        notes: [
          `Generated ${candidates.length} question(s) from your prompt — review labels, field types, validation and scoring in the Template Builder before publishing.`,
          'No data was sent to an external AI provider. Wire INFORMATION_SURVEY_AI_* configuration to enable a remote provider later.',
        ],
      };
    }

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

  private detectType(
    promptLower: string,
    explicit?: string,
  ):
    | 'information_request'
    | 'demand_survey'
    | 'market_survey'
    | 'supplier_assessment'
    | 'general_survey' {
    if (explicit) return explicit as never;
    const has = (...words: string[]) =>
      words.some((w) => promptLower.includes(w));
    if (
      has('đánh giá', 'năng lực', 'supplier assessment', 'iso', 'chứng nhận') &&
      has('supplier', 'nhà cung cấp', 'ncc')
    ) {
      return 'supplier_assessment';
    }
    if (has('nhu cầu', 'demand', 'khảo sát nhu cầu', 'dự kiến mua')) {
      return 'demand_survey';
    }
    if (has('thị trường', 'market', 'giá tham khảo')) return 'market_survey';
    if (
      has(
        'hồ sơ',
        'chứng nhận',
        'thông số',
        'kiểm định',
        'information request',
        'yêu cầu cung cấp',
      )
    ) {
      return 'information_request';
    }
    return 'general_survey';
  }

  private defaultNameForType(type: string): string {
    switch (type) {
      case 'supplier_assessment':
        return 'Supplier capability assessment (AI draft)';
      case 'demand_survey':
        return 'Demand survey (AI draft)';
      case 'market_survey':
        return 'Market survey (AI draft)';
      case 'information_request':
        return 'Information request (AI draft)';
      default:
        return 'General survey template (AI draft)';
    }
  }

  private defaultSectionTitle(type: string): string {
    switch (type) {
      case 'supplier_assessment':
        return 'Supplier capability';
      case 'demand_survey':
        return 'Planned demand';
      case 'market_survey':
        return 'Market information';
      case 'information_request':
        return 'Requested information';
      default:
        return 'Survey questions';
    }
  }

  /**
   * Splits a prompt into question candidates. Supported shapes:
   * - one question per line (bullets/numbering optional), with optional
   *   section headers ("Mục 1: Thông tin chung" or a line ending with ":")
   * - a single line with "gồm: a, b, c" / "including: a, b, c"
   * - several sentences separated by ";" or "."
   */
  private parsePromptCandidates(
    prompt: string,
  ): Array<{ text: string; section?: string }> {
    const clean = (raw: string): string =>
      raw
        .replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, '')
        .replace(/\?\s*$/, '')
        .trim();
    const lines = prompt
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const candidates: Array<{ text: string; section?: string }> = [];
    let currentSection: string | undefined;
    for (const line of lines) {
      const header =
        line.match(/^(?:mục|phần|section|part)\s*\d*\s*[:\-–]\s*(.+)$/i) ??
        (line.endsWith(':') && line.length <= 60 && !line.includes('?')
          ? [null, line.slice(0, -1)]
          : null);
      if (header) {
        currentSection = header[1].trim();
        continue;
      }
      const text = clean(line);
      if (text.length >= 3) candidates.push({ text, section: currentSection });
    }
    if (candidates.length >= 2) return candidates;

    // Single-line shapes: "gồm: a, b, c" or semicolon/sentence lists.
    const single = lines.join(' ');
    const listMatch = single.match(
      /(?:gồm|bao gồm|gồm có|including|includes?)\s*:?\s+(.+)$/i,
    );
    const listSource = listMatch
      ? listMatch[1]
      : single.includes(':')
        ? single.split(':').slice(1).join(':')
        : single;
    const parts = listSource
      .split(/[;,] ?/)
      .map((t) => clean(t))
      .filter((t) => t.length >= 3);
    const enoughParts = listMatch ? parts.length >= 2 : parts.length >= 3;
    return enoughParts ? parts.map((text) => ({ text })) : [];
  }

  private slugify(text: string): string {
    const ascii = text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48)
      .replace(/_+$/g, '');
    return ascii && /^[a-z]/.test(ascii) ? ascii : 'question';
  }

  /** Infers one form field (type, validation, semantic role) from a prompt line. */
  private buildFieldFromText(
    rawText: string,
    templateType: string,
    usedKeys: Set<string>,
  ): InformationFormField {
    const text = rawText.trim();
    const lower = text.toLowerCase();
    const has = (...words: string[]) => words.some((w) => lower.includes(w));
    const isDemand = templateType === 'demand_survey';

    const optionMatch = text.match(/\(([^)]+)\)\s*$/);
    const optionLabels = optionMatch
      ? optionMatch[1]
          .split(/[,/]/)
          .map((o) => o.trim())
          .filter(Boolean)
      : [];
    const label =
      text
        .replace(/\s*\(([^)]+)\)\s*$/, '')
        .replace(/\*$/, '')
        .trim() || text;
    const makeOptions = (labels: string[]) =>
      labels.map((l) => ({ value: this.slugify(l), label: l }));
    const defaultOptions = makeOptions(
      optionLabels.length >= 2 ? optionLabels : ['Option 1', 'Option 2'],
    );

    const baseKey = this.slugify(label);
    let key = baseKey;
    let suffix = 2;
    while (usedKeys.has(key)) {
      key = `${baseKey}_${suffix}`;
      suffix += 1;
    }
    usedKeys.add(key);

    const required =
      /bắt buộc|required|không được trống/.test(lower) || text.endsWith('*');
    const field: InformationFormField = { key, label, type: 'short_text' };

    if (has('hình ảnh', 'ảnh đại diện', 'image', 'photo')) {
      field.type = 'image_upload';
      field.validation = {
        allowedExtensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'],
        maxFiles: 5,
      };
    } else if (
      has(
        'tài liệu',
        'chứng từ',
        'hồ sơ',
        'tệp',
        'file',
        'đính kèm',
        'upload',
        'bản scan',
        'scan',
      )
    ) {
      field.type = 'file_upload';
      field.validation = {
        allowedExtensions: ['pdf', 'xlsx', 'docx', 'png', 'jpg'],
        maxFiles: 5,
      };
    } else if (has('phòng ban', 'department')) {
      field.type = 'department_selector';
      field.masterDataRef = 'department';
      if (isDemand) field.semanticRole = 'departmentId';
    } else if (has('chi nhánh', 'đơn vị', 'branch', 'organization unit')) {
      field.type = 'organization_unit_selector';
      field.masterDataRef = 'org_unit';
      if (isDemand) field.semanticRole = 'departmentId';
    } else if (has('trung tâm chi phí', 'cost center')) {
      field.type = 'cost_center_selector';
      field.masterDataRef = 'cost_center';
      if (isDemand) field.semanticRole = 'costCenterId';
    } else if (has('nhà cung cấp', 'supplier', 'ncc')) {
      field.type = 'supplier_selector';
      field.masterDataRef = 'supplier';
      if (isDemand) field.semanticRole = 'supplierId';
    } else if (
      has('hàng hóa', 'hang hoa', 'item', 'sản phẩm', 'vật tư', 'thiết bị')
    ) {
      if (isDemand && has('mô tả', 'tên hàng', 'tên sản phẩm')) {
        field.type = 'short_text';
        field.semanticRole = 'itemName';
      } else {
        field.type = 'item_selector';
        field.masterDataRef = 'item';
        if (isDemand) field.semanticRole = 'itemId';
      }
    } else if (
      has('nhân viên', 'người dùng', 'người phụ trách', 'user', 'employee')
    ) {
      field.type = 'user_selector';
      field.masterDataRef = 'user';
    } else if (
      has(
        'mức độ hài lòng',
        'đánh giá mức độ',
        'satisfaction',
        'rating',
        'thang điểm',
        'điểm đánh giá',
      )
    ) {
      // Before the currency rules: "đánh giá" contains "giá" and must not become currency.
      field.type = 'rating';
      field.validation = { min: 1, max: 5 };
      field.scoring = { mode: 'manual', maxPoints: 20 };
    } else if (
      has('khoảng ngày', 'date range') ||
      (has('từ ngày') && has('đến'))
    ) {
      field.type = 'date_range';
    } else if (
      has(
        'ngày cần',
        'ngày mong muốn',
        'ngày dự kiến',
        'ngày giao',
        'expected date',
        'deadline',
        'hạn',
      )
    ) {
      field.type = 'date';
      if (isDemand) {
        field.semanticRole = 'expectedDate';
        field.required = true;
      }
    } else if (has('đơn vị tính', 'uom', 'unit of measure')) {
      field.type = 'short_text';
      if (isDemand) field.semanticRole = 'uom';
    } else if (has('tiền tệ', 'currency')) {
      field.type = 'short_text';
      if (isDemand) field.semanticRole = 'currency';
    } else if (
      has('đơn giá', 'giá dự kiến', 'estimated unit price', 'unit price')
    ) {
      field.type = 'currency';
      if (isDemand) field.semanticRole = 'estimatedUnitPrice';
    } else if (
      has(
        'giá',
        'chi phí',
        'thành tiền',
        'price',
        'cost',
        'ngân sách',
        'amount',
      )
    ) {
      field.type = 'currency';
    } else if (has('mức ưu tiên', 'ưu tiên', 'priority')) {
      field.type = 'single_choice';
      field.options =
        optionLabels.length >= 2
          ? makeOptions(optionLabels)
          : [
              { value: 'low', label: 'Low' },
              { value: 'normal', label: 'Normal' },
              { value: 'high', label: 'High' },
              { value: 'urgent', label: 'Urgent' },
            ];
      if (isDemand) field.semanticRole = 'priority';
    } else if (has('chọn nhiều', 'multiple choice', 'multiple')) {
      field.type = 'multiple_choice';
      field.options = defaultOptions;
    } else if (has('chọn một', 'single choice')) {
      field.type = 'single_choice';
      field.options = defaultOptions;
    } else if (
      /(^|\s)có\s+.*\s+không(\s|\?|$)/.test(lower) ||
      /(^|\s)đã\s+.*\s+chưa(\s|\?|$)/.test(lower) ||
      has('yes/no')
    ) {
      field.type = 'yes_no';
    } else if (has('email')) {
      field.type = 'short_text';
      field.validation = { pattern: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$' };
    } else if (has('số lượng', 'quantity')) {
      field.type = 'number';
      field.validation = { min: 0 };
      field.required = true;
      if (isDemand) field.semanticRole = 'quantity';
    } else if (
      has('số', 'công suất', 'diện tích', 'năm kinh nghiệm', 'tuổi', 'count')
    ) {
      field.type = 'number';
      field.validation = { min: 0 };
    } else if (has('ngày', 'date')) {
      field.type = 'date';
      if (isDemand && has('cần', 'mong muốn', 'dự kiến', 'expected')) {
        field.semanticRole = 'expectedDate';
      }
    } else if (
      has(
        'mô tả',
        'chi tiết',
        'ý kiến',
        'nhận xét',
        'ghi chú',
        'lý do',
        'kinh nghiệm',
        'giới thiệu',
        'describe',
        'detail',
        'comment',
        'reason',
      )
    ) {
      field.type = 'long_text';
    }

    if (required && !field.required) field.required = true;
    return field;
  }

  private buildSectionsFromCandidates(
    candidates: Array<{ text: string; section?: string }>,
    templateType: string,
  ): InformationFormSection[] {
    const usedKeys = new Set<string>();
    const usedSectionKeys = new Set<string>();
    const sections: InformationFormSection[] = [];
    const sectionKeyFor = (title: string): string => {
      let key = this.slugify(title) || 'main';
      let suffix = 2;
      const base = key;
      while (usedSectionKeys.has(key)) {
        key = `${base}_${suffix}`;
        suffix += 1;
      }
      usedSectionKeys.add(key);
      return key;
    };
    for (const candidate of candidates) {
      const title = candidate.section ?? this.defaultSectionTitle(templateType);
      let section = sections.find((s) => s.title === title);
      if (!section) {
        section = {
          key: sectionKeyFor(title),
          title,
          sortOrder: sections.length,
          fields: [],
        };
        sections.push(section);
      }
      section.fields.push(
        this.buildFieldFromText(candidate.text, templateType, usedKeys),
      );
    }
    sections.forEach((section, i) => {
      section.sortOrder = i;
      section.fields.forEach((field, j) => {
        field.sortOrder = j;
      });
    });
    return sections;
  }
}
