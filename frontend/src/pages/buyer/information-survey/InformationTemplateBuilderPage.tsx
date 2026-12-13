import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Button, Card, Checkbox, Input, InputNumber, Modal, Popconfirm, Select, Space,
  Switch, Table, Tag, Typography, message,
} from 'antd';
import {
  ArrowDownOutlined, ArrowLeftOutlined, ArrowUpOutlined, CopyOutlined, DeleteOutlined,
  EyeOutlined, PlusOutlined, RedoOutlined, RobotOutlined, SaveOutlined, UndoOutlined, UploadOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useInformationSurveyApi } from '../../../api/information-survey';
import { DynamicFormRenderer } from '../../../components/information-survey/DynamicFormRenderer';
import type {
  InformationConditionGroup, InformationFieldType, InformationFormField,
  InformationFormSchema, InformationFormSection, InformationTemplateType,
} from '../../../types/information-survey';
import { flattenFields } from '../../../utils/dynamic-form';
import { InformationStatusTag, REQUEST_TYPE_LABELS } from './shared';
import { useI18n } from '../../../i18n/LocaleProvider';
import type { MessageKey } from '../../../i18n/messages';

const FIELD_TYPE_LABELS: Record<InformationFieldType, MessageKey> = {
  short_text: 'infoSurvey.field.short_text', long_text: 'infoSurvey.field.long_text', rich_text: 'infoSurvey.field.rich_text', number: 'infoSurvey.field.number',
  currency: 'infoSurvey.field.currency', percentage: 'infoSurvey.field.percentage', single_choice: 'infoSurvey.field.single_choice',
  multiple_choice: 'infoSurvey.field.multiple_choice', dropdown: 'infoSurvey.field.dropdown', checkbox: 'infoSurvey.field.checkbox', yes_no: 'infoSurvey.field.yes_no',
  date: 'infoSurvey.field.date', date_range: 'infoSurvey.field.date_range', file_upload: 'infoSurvey.field.file_upload', image_upload: 'infoSurvey.field.image_upload',
  rating: 'infoSurvey.field.rating', item_selector: 'infoSurvey.field.item_selector', supplier_selector: 'infoSurvey.field.supplier_selector',
  user_selector: 'infoSurvey.field.user_selector', department_selector: 'infoSurvey.field.department_selector',
  organization_unit_selector: 'infoSurvey.field.organization_unit_selector', cost_center_selector: 'infoSurvey.field.cost_center_selector',
  dynamic_table: 'infoSurvey.field.dynamic_table', section_header: 'infoSurvey.field.section_header', instruction_text: 'infoSurvey.field.instruction_text',
};

const OPERATORS = [
  'equals', 'not_equals', 'contains', 'greater_than', 'greater_than_or_equal', 'less_than',
  'less_than_or_equal', 'is_empty', 'is_not_empty', 'in', 'not_in',
] as const;

const SEMANTIC_ROLES = [
  'itemId', 'itemRef', 'itemName', 'itemCategory', 'quantity', 'uom', 'currency',
  'expectedDate', 'estimatedUnitPrice', 'priority', 'departmentId', 'costCenterId',
  'supplierId', 'supplierName',
];

function parseConditionText(text: string): unknown {
  if (text === 'true') return true;
  if (text === 'false') return false;
  if (text === '') return undefined;
  const n = Number(text);
  return Number.isFinite(n) && text.trim() !== '' ? n : text;
}

function ConditionEditor({ label, group, fields, onChange, disabled }: {
  label: string;
  group?: InformationConditionGroup | null;
  fields: Array<{ key: string; label: string }>;
  onChange: (g: InformationConditionGroup | null) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const conditions = group?.conditions ?? [];
  const update = (next: InformationConditionGroup['conditions'], logic?: 'AND' | 'OR') => {
    onChange(next.length ? { logic: logic ?? group?.logic ?? 'AND', conditions: next } : null);
  };
  return (
    <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 8, marginTop: 8 }}>
      <Typography.Text strong>{label}</Typography.Text>
      {conditions.length > 1 ? (
        <Select
          size="small" style={{ width: 90, marginLeft: 8 }} disabled={disabled} value={group?.logic ?? 'AND'}
          options={[{ value: 'AND', label: 'AND' }, { value: 'OR', label: 'OR' }]}
          onChange={(v) => update(conditions, v)}
        />
      ) : null}
      {conditions.map((c, i) => (
        <Space key={i} style={{ display: 'flex', marginTop: 6 }} wrap>
          <Select
            size="small" style={{ width: 130 }} disabled={disabled} placeholder={t('infoSurvey.create.fieldPh')} value={c.fieldKey || undefined}
            options={fields.map((f) => ({ value: f.key, label: f.label }))}
            onChange={(v) => update(conditions.map((x, j) => (j === i ? { ...x, fieldKey: v } : x)))}
          />
          <Select
            size="small" style={{ width: 140 }} disabled={disabled} value={c.operator}
            options={OPERATORS.map((o) => ({ value: o, label: o.replaceAll('_', ' ') }))}
            onChange={(v) => update(conditions.map((x, j) => (j === i ? { ...x, operator: v } : x)))}
          />
          {!['is_empty', 'is_not_empty'].includes(c.operator) ? (
            <Input
              size="small" style={{ width: 130 }} disabled={disabled}
              placeholder={c.operator === 'in' || c.operator === 'not_in' ? 'a, b, c' : 'Value'}
              value={Array.isArray(c.value) ? (c.value as unknown[]).join(', ') : c.value === undefined || c.value === null ? '' : String(c.value)}
              onChange={(e) => {
                const raw = e.target.value;
                const parsed = c.operator === 'in' || c.operator === 'not_in'
                  ? raw.split(',').map((s) => parseConditionText(s.trim())).filter((x) => x !== undefined)
                  : parseConditionText(raw);
                update(conditions.map((x, j) => (j === i ? { ...x, value: parsed } : x)));
              }}
            />
          ) : null}
          <Button size="small" type="text" danger icon={<DeleteOutlined />} disabled={disabled}
            onClick={() => update(conditions.filter((_, j) => j !== i))} />
        </Space>
      ))}
      <Button size="small" type="dashed" icon={<PlusOutlined />} disabled={disabled} style={{ marginTop: 6 }}
        onClick={() => update([...conditions, { fieldKey: fields[0]?.key ?? '', operator: 'equals', value: '' }])}>
        Add condition
      </Button>
    </div>
  );
}

const emptySchema = (): InformationFormSchema => ({
  sections: [
    {
      key: 'main', title: 'Main section', sortOrder: 0,
      fields: [
        { key: 'answer_text', label: 'Answer', type: 'short_text', required: true, sortOrder: 0 },
      ],
    },
  ],
});

export function InformationTemplateBuilderPage() {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const navigate = useNavigate();
  const params = useParams();
  const templateId = params.id && params.id !== 'new' ? params.id : undefined;

  const [meta, setMeta] = useState({ code: '', name: '', description: '', templateType: 'information_request' as InformationTemplateType, category: '' });
  const [realTemplateId, setRealTemplateId] = useState<string | undefined>(templateId);
  const [versionId, setVersionId] = useState<string | undefined>(undefined);
  const [versionNumber, setVersionNumber] = useState<number | null>(null);
  const [versionStatus, setVersionStatus] = useState<string>('draft');
  const [templateStatus, setTemplateStatus] = useState<string>('draft');
  const [versions, setVersions] = useState<Array<Record<string, unknown>>>([]);
  const [schema, setSchema] = useState<InformationFormSchema>(emptySchema);
  const [selected, setSelected] = useState<{ sectionKey: string; fieldKey?: string }>({ sectionKey: 'main' });
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, unknown>>({});
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const pastRef = useRef<InformationFormSchema[]>([]);
  const futureRef = useRef<InformationFormSchema[]>([]);
  const [, forceTick] = useState(0);

  const isPublishedVersion = versionStatus === 'published';
  const canEdit = !isPublishedVersion;

  const updateSchema = useCallback((next: InformationFormSchema, record = true) => {
    setSchema((prev) => {
      if (record) {
        pastRef.current = [...pastRef.current.slice(-49), structuredClone(prev)];
        futureRef.current = [];
      }
      return next;
    });
    setDirty(true);
  }, []);

  const undo = () => {
    const prev = pastRef.current.pop();
    if (!prev) return;
    futureRef.current = [...futureRef.current, structuredClone(schema)];
    setSchema(prev);
    setDirty(true);
    forceTick((x) => x + 1);
  };
  const redo = () => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current = [...pastRef.current, structuredClone(schema)];
    setSchema(next);
    setDirty(true);
    forceTick((x) => x + 1);
  };

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) { e.preventDefault(); e.returnValue = ''; }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const loadTemplate = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const t = await api.getTemplate(id);
      setMeta({ code: t.code, name: t.name, description: t.description ?? '', templateType: t.templateType, category: t.category ?? '' });
      setTemplateStatus(t.status);
      const vs = t.versions ?? [];
      setVersions(vs as unknown as Array<Record<string, unknown>>);
      const draft = vs.find((v) => v.status === 'draft');
      const current = draft ?? vs.find((v) => v.id === t.currentVersionId) ?? vs[0];
      if (current) {
        setVersionId(current.id);
        setVersionNumber(current.versionNumber);
        setVersionStatus(current.status);
        setSchema(current.schema);
        setSelected({ sectionKey: current.schema.sections[0]?.key ?? 'main' });
      }
      setRealTemplateId(id);
      setDirty(false);
      pastRef.current = [];
      futureRef.current = [];
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to load template');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (templateId) void loadTemplate(templateId);
  }, [templateId, loadTemplate]);

  const allFields = useMemo(() => flattenFields(schema), [schema]);
  const selectedField = selected.fieldKey
    ? allFields.find(({ field }) => field.key === selected.fieldKey)?.field
    : undefined;
  const selectedSection = schema.sections.find((s) => s.key === selected.sectionKey);

  const uniqueKey = (prefix: string) => {
    const existing = new Set(allFields.map(({ field }) => field.key));
    let n = existing.size + 1;
    let key = `${prefix}_${n}`;
    while (existing.has(key)) { n += 1; key = `${prefix}_${n}`; }
    return key;
  };

  const addField = (sectionKey: string, type: InformationFieldType) => {
    const key = uniqueKey(type.replaceAll('_', ' ').split(' ')[0]);
    const field: InformationFormField = {
      key, label: t(FIELD_TYPE_LABELS[type]), type, sortOrder: 999,
      ...(type === 'single_choice' || type === 'multiple_choice' || type === 'dropdown'
        ? { options: [{ value: 'option_1', label: 'Option 1' }, { value: 'option_2', label: 'Option 2' }] } : {}),
      ...(type === 'dynamic_table'
        ? { columns: [{ key: 'name', label: 'Name', type: 'short_text', required: true }, { key: 'quantity', label: 'Quantity', type: 'number' }] } : {}),
      ...(type === 'date_range' ? {} : {}),
    };
    updateSchema({
      ...schema,
      sections: schema.sections.map((s) => (s.key === sectionKey ? { ...s, fields: [...s.fields, field] } : s)),
    });
    setSelected({ sectionKey, fieldKey: key });
  };

  const patchField = (sectionKey: string, fieldKey: string, patch: Partial<InformationFormField>) => {
    updateSchema({
      ...schema,
      sections: schema.sections.map((s) => (s.key !== sectionKey ? s : {
        ...s,
        fields: s.fields.map((f) => (f.key === fieldKey ? { ...f, ...patch } : f)),
      })),
    });
  };

  const patchSection = (sectionKey: string, patch: Partial<InformationFormSection>) => {
    updateSchema({
      ...schema,
      sections: schema.sections.map((s) => (s.key === sectionKey ? { ...s, ...patch } : s)),
    });
  };

  const remapFieldKey = (oldKey: string, newKey: string) => {
    const remapGroup = (g?: InformationConditionGroup | null): InformationConditionGroup | null | undefined => {
      if (!g) return g;
      return { ...g, conditions: g.conditions.map((c) => (c.fieldKey === oldKey ? { ...c, fieldKey: newKey } : c)) };
    };
    updateSchema({
      ...schema,
      sections: schema.sections.map((s) => ({
        ...s,
        visibility: remapGroup(s.visibility),
        fields: s.fields.map((f) => ({
          ...f,
          key: f.key === oldKey ? newKey : f.key,
          visibility: remapGroup(f.visibility),
          requiredWhen: remapGroup(f.requiredWhen),
        })),
      })),
    });
    setSelected({ sectionKey: selected.sectionKey, fieldKey: newKey });
  };

  const moveField = (fromSection: string, fieldKey: string, toSection: string, toIndex?: number) => {
    const moving = schema.sections.find((s) => s.key === fromSection)?.fields.find((f) => f.key === fieldKey);
    if (!moving) return;
    const without = schema.sections.map((s) => (s.key === fromSection
      ? { ...s, fields: s.fields.filter((f) => f.key !== fieldKey) } : s));
    const sections = without.map((s) => {
      if (s.key !== toSection) return s;
      const fields = [...s.fields];
      fields.splice(toIndex ?? fields.length, 0, moving);
      return { ...s, fields };
    });
    updateSchema({ ...schema, sections });
    setSelected({ sectionKey: toSection, fieldKey });
  };

  const saveDraft = async (): Promise<string | undefined> => {
    setSaving(true);
    try {
      if (!realTemplateId) {
        const created = await api.createTemplate({ ...meta, schema });
        setRealTemplateId(created.id);
        const v = (created as unknown as { currentVersion?: { id: string; versionNumber: number; status: string } }).currentVersion;
        if (v) { setVersionId(v.id); setVersionNumber(v.versionNumber); setVersionStatus(v.status); }
        setDirty(false);
        message.success(t('infoSurvey.builder.draftCreated'));
        navigate(`/buyer/information-survey/templates/${created.id}/builder`, { replace: true });
        return created.id;
      }
      if (!versionId) throw new Error('No draft version loaded');
      const saved = await api.updateTemplateVersion({ templateId: realTemplateId, versionId, schema });
      setVersionNumber(saved.versionNumber);
      setDirty(false);
      message.success(t('infoSurvey.builder.draftSaved'));
      return realTemplateId;
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    try {
      let tid = realTemplateId;
      let vid = versionId;
      if (dirty || !tid || !vid) {
        tid = await saveDraft();
        if (!tid) return;
        const t = await api.getTemplate(tid);
        const v = (t.versions ?? []).find((x) => x.status === 'draft') ?? (t.versions ?? [])[0];
        vid = v?.id ?? vid;
        if (v) { setVersionId(v.id); setVersionNumber(v.versionNumber); setVersionStatus(v.status); }
      }
      if (!tid || !vid) return;
      const published = await api.publishTemplateVersion({ templateId: tid, versionId: vid });
      setVersionStatus(published.status);
      setTemplateStatus('published');
      message.success(`Template v${published.versionNumber} ${t('infoSurvey.builder.publishedSuccess')}`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Publish failed');
    }
  };

  const createNewVersion = async () => {
    if (!realTemplateId) return;
    try {
      const v = await api.createTemplateVersion({ templateId: realTemplateId });
      setVersionId(v.id);
      setVersionNumber(v.versionNumber);
      setVersionStatus(v.status);
      setSchema(v.schema);
      setDirty(false);
      message.success(`Draft v${v.versionNumber} created from the published version`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to create new version');
    }
  };

  const applyAiSuggestion = async () => {
    try {
      const res = await api.suggestTemplate({ prompt: aiPrompt });
      updateSchema(res.schema);
      setMeta((m) => ({ ...m, templateType: res.templateType, name: m.name || res.suggestedName }));
      setAiOpen(false);
      message.success(t('infoSurvey.builder.aiApplied'));
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'AI suggestion failed');
    }
  };

  const fieldOptionsForConditions = allFields
    .filter(({ field }) => field.key !== selected.fieldKey)
    .map(({ field }) => ({ key: field.key, label: field.label }));

  return (
    <div>
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#fff', padding: '8px 0', borderBottom: '1px solid #f0f0f0', marginBottom: 12 }}>
        <Space wrap>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/buyer/information-survey/templates')}>{t('infoSurvey.templates.title')}</Button>
          <Typography.Title level={4} style={{ margin: 0 }}>{meta.name || t('infoSurvey.templates.new')}</Typography.Title>
          {versionNumber != null ? <Tag>v{versionNumber}</Tag> : null}
          <InformationStatusTag status={versionStatus} />
          <InformationStatusTag status={templateStatus} />
          {dirty ? <Tag color="orange">{t('infoSurvey.builder.unsaved')}</Tag> : null}
          <Button icon={<UndoOutlined />} disabled={!pastRef.current.length} onClick={undo}>{t('infoSurvey.builder.undo')}</Button>
          <Button icon={<RedoOutlined />} disabled={!futureRef.current.length} onClick={redo}>{t('infoSurvey.builder.redo')}</Button>
          <Button icon={<EyeOutlined />} onClick={() => { setPreviewAnswers({}); setPreviewOpen(true); }}>{t('infoSurvey.builder.preview')}</Button>
          <Button icon={<RobotOutlined />} onClick={() => setAiOpen(true)} disabled={!canEdit}>{t('infoSurvey.builder.aiSuggest')}</Button>
          <Button icon={<SaveOutlined />} loading={saving} disabled={!canEdit} onClick={() => void saveDraft().catch((e) => message.error(e instanceof Error ? e.message : 'Save failed'))}>{t('infoSurvey.builder.saveDraft')}</Button>
          <Button type="primary" icon={<UploadOutlined />} disabled={!canEdit || versionStatus === 'published'} onClick={() => void publish()}>{t('infoSurvey.builder.publish')}</Button>
          {realTemplateId ? <Button onClick={() => setHistoryOpen(true)}>{t('infoSurvey.builder.versionHistory')}</Button> : null}
          {canEdit ? null : (
            <Button onClick={() => void createNewVersion()}>{t('infoSurvey.builder.createNewVersion')}</Button>
          )}
          {realTemplateId && templateStatus !== 'archived' ? (
            <Popconfirm
              title={t('infoSurvey.builder.archiveConfirm')}
              onConfirm={async () => {
                try {
                  await api.archiveTemplate(realTemplateId);
                  setTemplateStatus('archived');
                  message.success(t('infoSurvey.builder.archive'));
                } catch (err) { message.error(err instanceof Error ? err.message : 'Archive failed'); }
              }}
            >
              <Button danger>{t('infoSurvey.builder.archive')}</Button>
            </Popconfirm>
          ) : null}
        </Space>
      </div>

      {isPublishedVersion ? (
        <Alert type="info" showIcon style={{ marginBottom: 12 }}
          message={t('infoSurvey.builder.publishedImmutable')} />
      ) : null}
      {loading ? <Typography.Text>{t('infoSurvey.builder.loading')}</Typography.Text> : null}

      <Card size="small" style={{ marginBottom: 12 }} title={t('infoSurvey.builder.templateInfo')}>
        <Space wrap>
          <Input style={{ width: 180 }} placeholder={t('infoSurvey.builder.codePh')} value={meta.code} disabled={Boolean(realTemplateId) || !canEdit}
            onChange={(e) => { setMeta({ ...meta, code: e.target.value }); setDirty(true); }} />
          <Input style={{ width: 280 }} placeholder={t('infoSurvey.builder.namePh')} value={meta.name} disabled={!canEdit}
            onChange={(e) => { setMeta({ ...meta, name: e.target.value }); setDirty(true); }} />
          <Select
            style={{ width: 200 }} disabled={Boolean(realTemplateId) || !canEdit} value={meta.templateType}
            options={Object.entries(REQUEST_TYPE_LABELS).map(([value, label]) => ({ value, label: t(label) }))}
            onChange={(v) => { setMeta({ ...meta, templateType: v }); setDirty(true); }}
          />
          <Input style={{ width: 180 }} placeholder={t('infoSurvey.builder.categoryPh')} value={meta.category} disabled={!canEdit}
            onChange={(e) => { setMeta({ ...meta, category: e.target.value }); setDirty(true); }} />
          <Input style={{ width: 300 }} placeholder={t('infoSurvey.builder.descriptionPh')} value={meta.description} disabled={!canEdit}
            onChange={(e) => { setMeta({ ...meta, description: e.target.value }); setDirty(true); }} />
        </Space>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: `${leftOpen ? '200px' : '36px'} 1fr ${rightOpen ? '330px' : '36px'}`, gap: 12, alignItems: 'start' }}>
        <Card size="small" title={leftOpen ? t('infoSurvey.builder.fieldLibrary') : ''} extra={<Button type="text" size="small" onClick={() => setLeftOpen(!leftOpen)}>{leftOpen ? '‹' : '›'}</Button>}>
          {leftOpen ? (
            <Space direction="vertical" style={{ width: '100%' }}>
              <Typography.Text type="secondary">{t('infoSurvey.builder.dragHint')}</Typography.Text>
              {(Object.keys(FIELD_TYPE_LABELS) as InformationFieldType[]).map((ft) => (
                <Button
                  key={ft} block size="small" style={{ textAlign: 'left' }}
                  draggable={canEdit}
                  onDragStart={(e) => { e.dataTransfer.setData('text/plain', `new:${ft}`); }}
                  onClick={() => canEdit && addField(selected.sectionKey, ft)}
                >
                  {t(FIELD_TYPE_LABELS[ft])}
                </Button>
              ))}
            </Space>
          ) : null}
        </Card>

        <div>
          {schema.sections.map((section, sIdx) => (
            <Card
              key={section.key}
              size="small"
              style={{ marginBottom: 12, outline: selected.sectionKey === section.key && !selected.fieldKey ? '2px solid #1677ff' : undefined }}
              title={(
                <Space>
                  <span>{section.title}</span>
                  {section.repeatable ? <Tag color="purple">{t('infoSurvey.builder.repeatable')}</Tag> : null}
                  <Tag>{section.fields.length} {t('infoSurvey.builder.fieldsCount')}</Tag>
                </Space>
              )}
              extra={(
                <Space size={4}>
                  <Button size="small" disabled={!canEdit || sIdx === 0} icon={<ArrowUpOutlined />} onClick={() => {
                    const sections = [...schema.sections];
                    [sections[sIdx - 1], sections[sIdx]] = [sections[sIdx], sections[sIdx - 1]];
                    updateSchema({ ...schema, sections });
                  }} />
                  <Button size="small" disabled={!canEdit || sIdx === schema.sections.length - 1} icon={<ArrowDownOutlined />} onClick={() => {
                    const sections = [...schema.sections];
                    [sections[sIdx + 1], sections[sIdx]] = [sections[sIdx], sections[sIdx + 1]];
                    updateSchema({ ...schema, sections });
                  }} />
                  <Button size="small" onClick={() => setSelected({ sectionKey: section.key })}>{t('infoSurvey.builder.sectionSettings')}</Button>
                  <Popconfirm title={t('infoSurvey.builder.deleteSectionConfirm')} disabled={!canEdit} onConfirm={() => {
                    updateSchema({ ...schema, sections: schema.sections.filter((s) => s.key !== section.key) });
                    setSelected({ sectionKey: schema.sections.find((s) => s.key !== section.key)?.key ?? '' });
                  }}>
                    <Button size="small" danger icon={<DeleteOutlined />} disabled={!canEdit} />
                  </Popconfirm>
                </Space>
              )}
              onDragOver={(e) => { if (canEdit) e.preventDefault(); }}
              onDrop={(e) => {
                if (!canEdit) return;
                e.preventDefault();
                const data = e.dataTransfer.getData('text/plain');
                if (data.startsWith('new:')) {
                  addField(section.key, data.slice(4) as InformationFieldType);
                } else if (data.startsWith('move:')) {
                  const [, fromSection, fieldKey] = data.split(':');
                  moveField(fromSection, fieldKey, section.key);
                }
                setSelected({ sectionKey: section.key });
              }}
            >
              {section.description ? <Typography.Paragraph type="secondary">{section.description}</Typography.Paragraph> : null}
              {section.fields.map((field, fIdx) => {
                const isSel = selected.fieldKey === field.key;
                return (
                  <div
                    key={field.key}
                    draggable={canEdit}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', `move:${section.key}:${field.key}`)}
                    onClick={() => setSelected({ sectionKey: section.key, fieldKey: field.key })}
                    style={{
                      border: isSel ? '2px solid #1677ff' : '1px solid #e8e8e8', borderRadius: 8,
                      padding: '8px 10px', marginBottom: 8, cursor: canEdit ? 'grab' : 'default', background: isSel ? '#f0f7ff' : '#fff',
                    }}
                  >
                    <Space wrap>
                      <Tag color="blue">{FIELD_TYPE_LABELS[field.type] ? t(FIELD_TYPE_LABELS[field.type]) : field.type}</Tag>
                      <Typography.Text strong>{field.label}</Typography.Text>
                      <Typography.Text type="secondary">{field.key}</Typography.Text>
                      {field.required ? <Tag color="red">{t('infoSurvey.builder.required')}</Tag> : null}
                      {field.visibility ? <Tag color="orange">{t('infoSurvey.builder.conditional')}</Tag> : null}
                      {field.scoring?.mode === 'auto' ? <Tag color="green">{t('infoSurvey.builder.autoScore')}</Tag> : null}
                      {field.scoring?.mode === 'manual' ? <Tag color="green">{t('infoSurvey.builder.manualScore')}</Tag> : null}
                    </Space>
                    <Space size={4} style={{ float: 'right' }}>
                      <Button size="small" type="text" icon={<ArrowUpOutlined />} disabled={!canEdit || fIdx === 0}
                        onClick={(e) => { e.stopPropagation(); moveField(section.key, field.key, section.key, fIdx - 1); }} />
                      <Button size="small" type="text" icon={<ArrowDownOutlined />} disabled={!canEdit || fIdx === section.fields.length - 1}
                        onClick={(e) => { e.stopPropagation(); moveField(section.key, field.key, section.key, fIdx + 1); }} />
                      <Button size="small" type="text" icon={<CopyOutlined />} disabled={!canEdit} onClick={(e) => {
                        e.stopPropagation();
                        const copy: InformationFormField = { ...structuredClone(field), key: uniqueKey(field.key), label: `${field.label} (copy)` };
                        updateSchema({
                          ...schema,
                          sections: schema.sections.map((s) => (s.key === section.key ? { ...s, fields: [...s.fields, copy] } : s)),
                        });
                      }} />
                      <Button size="small" type="text" danger icon={<DeleteOutlined />} disabled={!canEdit} onClick={(e) => {
                        e.stopPropagation();
                        updateSchema({
                          ...schema,
                          sections: schema.sections.map((s) => (s.key === section.key ? { ...s, fields: s.fields.filter((x) => x.key !== field.key) } : s)),
                        });
                        setSelected({ sectionKey: section.key });
                      }} />
                    </Space>
                  </div>
                );
              })}
              {canEdit ? (
                <Button type="dashed" block icon={<PlusOutlined />} onClick={() => addField(section.key, 'short_text')}>
                  {t('infoSurvey.builder.addField')}
                </Button>
              ) : null}
            </Card>
          ))}
          {canEdit ? (
            <Button type="dashed" block size="large" icon={<PlusOutlined />} onClick={() => {
              const key = uniqueKey('section');
              const section: InformationFormSection = { key, title: 'New section', fields: [], sortOrder: schema.sections.length };
              updateSchema({ ...schema, sections: [...schema.sections, section] });
              setSelected({ sectionKey: key });
            }}>
              {t('infoSurvey.builder.addSection')}
            </Button>
          ) : null}
        </div>

        <Card size="small" title={rightOpen ? t('infoSurvey.builder.settings') : ''} extra={<Button type="text" size="small" onClick={() => setRightOpen(!rightOpen)}>{rightOpen ? '›' : '‹'}</Button>}>
          {rightOpen && selectedField && selectedSection ? (
            <Space direction="vertical" style={{ width: '100%' }}>
              <Typography.Text strong>Field: {selectedField.label}</Typography.Text>
              <Input addonBefore={t('infoSurvey.builder.label')} value={selectedField.label} disabled={!canEdit}
                onChange={(e) => patchField(selectedSection.key, selectedField.key, { label: e.target.value })} />
              <Input addonBefore={t('infoSurvey.builder.fieldKey')} value={selectedField.key} disabled={!canEdit}
                onChange={(e) => remapFieldKey(selectedField.key, e.target.value.trim() || selectedField.key)} />
              <Select style={{ width: '100%' }} value={selectedField.type} disabled={!canEdit}
                options={(Object.keys(FIELD_TYPE_LABELS) as InformationFieldType[]).map((t) => ({ value: t, label: FIELD_TYPE_LABELS[t] }))}
                onChange={(v) => patchField(selectedSection.key, selectedField.key, { type: v })} />
              <Input addonBefore={t('infoSurvey.builder.description')} value={selectedField.description ?? ''} disabled={!canEdit}
                onChange={(e) => patchField(selectedSection.key, selectedField.key, { description: e.target.value })} />
              <Input addonBefore={t('infoSurvey.builder.placeholder')} value={selectedField.placeholder ?? ''} disabled={!canEdit}
                onChange={(e) => patchField(selectedSection.key, selectedField.key, { placeholder: e.target.value })} />
              <Space wrap>
                <Checkbox checked={Boolean(selectedField.required)} disabled={!canEdit}
                  onChange={(e) => patchField(selectedSection.key, selectedField.key, { required: e.target.checked })}>{t('infoSurvey.builder.requiredShort')}</Checkbox>
                <Checkbox checked={Boolean(selectedField.readonly)} disabled={!canEdit}
                  onChange={(e) => patchField(selectedSection.key, selectedField.key, { readonly: e.target.checked })}>{t('infoSurvey.builder.readonly')}</Checkbox>
                <Checkbox checked={Boolean(selectedField.multiple)} disabled={!canEdit}
                  onChange={(e) => patchField(selectedSection.key, selectedField.key, { multiple: e.target.checked })}>{t('infoSurvey.builder.multiple')}</Checkbox>
              </Space>
              <ConditionEditor label={t('infoSurvey.builder.showOnlyWhen')} group={selectedField.visibility} fields={fieldOptionsForConditions} disabled={!canEdit}
                onChange={(g) => patchField(selectedSection.key, selectedField.key, { visibility: g })} />
              <ConditionEditor label={t('infoSurvey.builder.requiredWhen')} group={selectedField.requiredWhen} fields={fieldOptionsForConditions} disabled={!canEdit}
                onChange={(g) => patchField(selectedSection.key, selectedField.key, { requiredWhen: g })} />
              <Typography.Text strong>{t('infoSurvey.builder.validation')}</Typography.Text>
              <Space wrap>
                <InputNumber addonBefore={t('infoSurvey.builder.min')} value={selectedField.validation?.min} disabled={!canEdit} onChange={(v) => patchField(selectedSection.key, selectedField.key, { validation: { ...selectedField.validation, min: v ?? undefined } })} />
                <InputNumber addonBefore={t('infoSurvey.builder.max')} value={selectedField.validation?.max} disabled={!canEdit} onChange={(v) => patchField(selectedSection.key, selectedField.key, { validation: { ...selectedField.validation, max: v ?? undefined } })} />
                <InputNumber addonBefore={t('infoSurvey.builder.minLen')} value={selectedField.validation?.minLength} disabled={!canEdit} onChange={(v) => patchField(selectedSection.key, selectedField.key, { validation: { ...selectedField.validation, minLength: v ?? undefined } })} />
                <InputNumber addonBefore={t('infoSurvey.builder.maxLen')} value={selectedField.validation?.maxLength} disabled={!canEdit} onChange={(v) => patchField(selectedSection.key, selectedField.key, { validation: { ...selectedField.validation, maxLength: v ?? undefined } })} />
                <InputNumber addonBefore={t('infoSurvey.builder.maxFileMb')} value={selectedField.validation?.maxFileSizeMb} disabled={!canEdit} onChange={(v) => patchField(selectedSection.key, selectedField.key, { validation: { ...selectedField.validation, maxFileSizeMb: v ?? undefined } })} />
                <InputNumber addonBefore={t('infoSurvey.builder.maxFiles')} value={selectedField.validation?.maxFiles} disabled={!canEdit} onChange={(v) => patchField(selectedSection.key, selectedField.key, { validation: { ...selectedField.validation, maxFiles: v ?? undefined } })} />
              </Space>
              <Input addonBefore={t('infoSurvey.builder.pattern')} value={selectedField.validation?.pattern ?? ''} disabled={!canEdit}
                onChange={(e) => patchField(selectedSection.key, selectedField.key, { validation: { ...selectedField.validation, pattern: e.target.value || undefined } })} />
              <Input addonBefore={t('infoSurvey.builder.fileExt')} value={(selectedField.validation?.allowedExtensions ?? []).join(',')} disabled={!canEdit}
                onChange={(e) => patchField(selectedSection.key, selectedField.key, { validation: { ...selectedField.validation, allowedExtensions: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) } })} />
              {['single_choice', 'multiple_choice', 'dropdown'].includes(selectedField.type) ? (
                <div>
                  <Typography.Text strong>{t('infoSurvey.builder.options')}</Typography.Text>
                  {(selectedField.options ?? []).map((o, i) => (
                    <Space key={i} style={{ display: 'flex', marginTop: 4 }}>
                      <Input size="small" style={{ width: 110 }} value={o.value} disabled={!canEdit} placeholder="value"
                        onChange={(e) => patchField(selectedSection.key, selectedField.key, { options: (selectedField.options ?? []).map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
                      <Input size="small" style={{ width: 110 }} value={o.label} disabled={!canEdit} placeholder="label"
                        onChange={(e) => patchField(selectedSection.key, selectedField.key, { options: (selectedField.options ?? []).map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                      <InputNumber size="small" style={{ width: 80 }} value={o.score} disabled={!canEdit} placeholder="score"
                        onChange={(v) => patchField(selectedSection.key, selectedField.key, { options: (selectedField.options ?? []).map((x, j) => (j === i ? { ...x, score: v ?? undefined } : x)) })} />
                      <Button size="small" type="text" danger icon={<DeleteOutlined />} disabled={!canEdit}
                        onClick={() => patchField(selectedSection.key, selectedField.key, { options: (selectedField.options ?? []).filter((_, j) => j !== i) })} />
                    </Space>
                  ))}
                  <Button size="small" type="dashed" icon={<PlusOutlined />} disabled={!canEdit} style={{ marginTop: 6 }}
                    onClick={() => patchField(selectedSection.key, selectedField.key, { options: [...(selectedField.options ?? []), { value: `option_${(selectedField.options?.length ?? 0) + 1}`, label: 'New option' }] })}>
                    {t('infoSurvey.builder.addOption')}
                  </Button>
                </div>
              ) : null}
              {selectedField.type === 'dynamic_table' ? (
                <div>
                  <Typography.Text strong>{t('infoSurvey.builder.tableColumns')}</Typography.Text>
                  {(selectedField.columns ?? []).map((c, i) => (
                    <Space key={i} style={{ display: 'flex', marginTop: 4 }}>
                      <Input size="small" style={{ width: 100 }} value={c.key} disabled={!canEdit} placeholder="key"
                        onChange={(e) => patchField(selectedSection.key, selectedField.key, { columns: (selectedField.columns ?? []).map((x, j) => (j === i ? { ...x, key: e.target.value } : x)) })} />
                      <Input size="small" style={{ width: 110 }} value={c.label} disabled={!canEdit} placeholder="label"
                        onChange={(e) => patchField(selectedSection.key, selectedField.key, { columns: (selectedField.columns ?? []).map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                      <Select size="small" style={{ width: 110 }} value={c.type ?? 'short_text'} disabled={!canEdit}
                        options={['short_text', 'number', 'currency', 'date', 'single_choice', 'dropdown'].map((t) => ({ value: t, label: t }))}
                        onChange={(v) => patchField(selectedSection.key, selectedField.key, { columns: (selectedField.columns ?? []).map((x, j) => (j === i ? { ...x, type: v } : x)) })} />
                      <Checkbox checked={Boolean(c.required)} disabled={!canEdit}
                        onChange={(e) => patchField(selectedSection.key, selectedField.key, { columns: (selectedField.columns ?? []).map((x, j) => (j === i ? { ...x, required: e.target.checked } : x)) })}>{t('infoSurvey.builder.requiredShort')}</Checkbox>
                    </Space>
                  ))}
                  <Button size="small" type="dashed" icon={<PlusOutlined />} disabled={!canEdit} style={{ marginTop: 6 }}
                    onClick={() => patchField(selectedSection.key, selectedField.key, { columns: [...(selectedField.columns ?? []), { key: `col_${(selectedField.columns?.length ?? 0) + 1}`, label: 'Column', type: 'short_text' }] })}>
                    {t('infoSurvey.builder.addColumn')}
                  </Button>
                </div>
              ) : null}
              <Typography.Text strong>{t('infoSurvey.builder.scoringSemantics')}</Typography.Text>
              <Select style={{ width: '100%' }} value={selectedField.scoring?.mode ?? 'none'} disabled={!canEdit}
                options={[{ value: 'none', label: t('infoSurvey.builder.noScoring') }, { value: 'auto', label: t('infoSurvey.builder.autoScoring') }, { value: 'manual', label: t('infoSurvey.builder.manualScoringOpt') }]}
                onChange={(v) => patchField(selectedSection.key, selectedField.key, { scoring: { ...selectedField.scoring, mode: v } })} />
              <Space wrap>
                <InputNumber addonBefore={t('infoSurvey.builder.maxPoints')} value={selectedField.scoring?.maxPoints} disabled={!canEdit}
                  onChange={(v) => patchField(selectedSection.key, selectedField.key, { scoring: { ...selectedField.scoring, mode: selectedField.scoring?.mode ?? 'auto', maxPoints: v ?? undefined } })} />
                <InputNumber addonBefore={t('infoSurvey.builder.points')} value={selectedField.scoring?.points} disabled={!canEdit}
                  onChange={(v) => patchField(selectedSection.key, selectedField.key, { scoring: { ...selectedField.scoring, mode: selectedField.scoring?.mode ?? 'auto', points: v ?? undefined } })} />
                <InputNumber addonBefore={t('infoSurvey.builder.weight')} value={selectedField.weight} disabled={!canEdit}
                  onChange={(v) => patchField(selectedSection.key, selectedField.key, { weight: v ?? undefined })} />
              </Space>
              <Input addonBefore={t('infoSurvey.builder.correctValues')} disabled={!canEdit}
                value={Array.isArray(selectedField.scoring?.correctValues) ? selectedField.scoring.correctValues.map(String).join(',') : ''}
                onChange={(e) => patchField(selectedSection.key, selectedField.key, { scoring: { ...selectedField.scoring, mode: 'auto', correctValues: e.target.value.split(',').map((s) => parseConditionText(s.trim())).filter((x) => x !== undefined && x !== '') } })} />
              <Select style={{ width: '100%' }} allowClear placeholder={t('infoSurvey.builder.semanticRolePh')} value={selectedField.semanticRole ?? undefined} disabled={!canEdit}
                options={SEMANTIC_ROLES.map((r) => ({ value: r, label: r }))}
                onChange={(v) => patchField(selectedSection.key, selectedField.key, { semanticRole: v ?? null })} />
              <Select style={{ width: '100%' }} allowClear placeholder={t('infoSurvey.builder.masterDataRefPh')} value={selectedField.masterDataRef ?? undefined} disabled={!canEdit}
                options={['item', 'supplier', 'user', 'department', 'org_unit', 'cost_center'].map((r) => ({ value: r, label: r }))}
                onChange={(v) => patchField(selectedSection.key, selectedField.key, { masterDataRef: (v ?? null) as InformationFormField['masterDataRef'] })} />
            </Space>
          ) : rightOpen && selectedSection ? (
            <Space direction="vertical" style={{ width: '100%' }}>
              <Typography.Text strong>{t('infoSurvey.builder.sectionSettings')}</Typography.Text>
              <Input addonBefore={t('infoSurvey.builder.sectionTitle')} value={selectedSection.title} disabled={!canEdit}
                onChange={(e) => patchSection(selectedSection.key, { title: e.target.value })} />
              <Input addonBefore={t('infoSurvey.builder.description')} value={selectedSection.description ?? ''} disabled={!canEdit}
                onChange={(e) => patchSection(selectedSection.key, { description: e.target.value })} />
              <Space>
                <Switch checked={Boolean(selectedSection.repeatable)} disabled={!canEdit}
                  onChange={(v) => patchSection(selectedSection.key, { repeatable: v })} />
                <Typography.Text>{t('infoSurvey.builder.repeatableSection')}</Typography.Text>
              </Space>
              <Space wrap>
                <InputNumber addonBefore={t('infoSurvey.builder.minRows')} value={selectedSection.minRows} disabled={!canEdit}
                  onChange={(v) => patchSection(selectedSection.key, { minRows: v ?? undefined })} />
                <InputNumber addonBefore={t('infoSurvey.builder.maxRows')} value={selectedSection.maxRows} disabled={!canEdit}
                  onChange={(v) => patchSection(selectedSection.key, { maxRows: v ?? undefined })} />
              </Space>
              <ConditionEditor label={t('infoSurvey.builder.showSectionWhen')} group={selectedSection.visibility}
                fields={allFields.filter(({ section }) => section.key !== selectedSection.key).map(({ field }) => ({ key: field.key, label: field.label }))}
                disabled={!canEdit}
                onChange={(g) => patchSection(selectedSection.key, { visibility: g })} />
              <Switch checked={schema.scoring?.enabled ?? false} disabled={!canEdit}
                onChange={(v) => updateSchema({ ...schema, scoring: { enabled: v } })} />
              <Typography.Text>{t('infoSurvey.builder.scoringEnabled')}</Typography.Text>
            </Space>
          ) : rightOpen ? (
            <Typography.Text type="secondary">{t('infoSurvey.builder.selectHint')}</Typography.Text>
          ) : null}
        </Card>
      </div>

      <Modal title={t('infoSurvey.builder.previewTitle')} open={previewOpen} onCancel={() => setPreviewOpen(false)} footer={null} width={860} destroyOnHidden>
        <DynamicFormRenderer schema={schema} answers={previewAnswers} onChange={setPreviewAnswers} />
        <Typography.Text type="secondary">{t('infoSurvey.builder.previewNote')}</Typography.Text>
      </Modal>

      <Modal title={t('infoSurvey.builder.aiTitle')} open={aiOpen} onOk={() => void applyAiSuggestion()} onCancel={() => setAiOpen(false)} okText={t('infoSurvey.builder.aiOk')}>
        <Space direction="vertical" style={{ width: '100%' }}>
          <Typography.Text type="secondary">
            {t('infoSurvey.builder.aiDesc')}
          </Typography.Text>
          <Input.TextArea rows={4} value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)}
            placeholder={t('infoSurvey.builder.aiPh')} />
        </Space>
      </Modal>

      <Modal title={t('infoSurvey.builder.versionHistory')} open={historyOpen} onCancel={() => setHistoryOpen(false)} footer={null} width={760} destroyOnHidden>
        <Table
          size="small" pagination={false} rowKey={(r) => String(r.id)}
          dataSource={versions}
          columns={[
            { title: t('infoSurvey.templates.version'), render: (_v, r) => `v${String(r.versionNumber)}` },
            { title: t('infoSurvey.templates.status'), dataIndex: 'status', render: (v: string) => <InformationStatusTag status={v} /> },
            { title: t('infoSurvey.templates.fields'), dataIndex: 'fieldCount' },
            { title: t('infoSurvey.templates.requests'), dataIndex: 'requestCount', render: (v: number | undefined) => v ?? 0 },
            { title: t('infoSurvey.templates.lastUpdated'), dataIndex: 'publishedAt', render: (v: string | null) => v ?? '—' },
          ]}
        />
      </Modal>
    </div>
  );
}
