import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  App as AntApp,
  Button,
  Checkbox,
  Descriptions,
  Drawer,
  Input,
  Popconfirm,
  Radio,
  Select,
  Skeleton,
  Space,
  Switch,
  Tag,
  Typography,
} from 'antd';
import { DeleteOutlined, EditOutlined } from '@ant-design/icons';
import {
  useInformationSurveyApi,
} from '../../api/information-survey';
import { useI18n } from '../../i18n/LocaleProvider';
import type {
  FieldOverrides,
  InformationFormSchema,
  InformationTemplate,
  PrLineRequirement,
  RfqRequirementLevel,
} from '../../types/information-survey';
import { flattenFields } from '../../utils/dynamic-form';
import { DynamicFormRenderer } from './DynamicFormRenderer';
import { RequirementLevelTag } from './rfq-requirement-shared';

export type PrLineOption = { id: string; lineNumber: number; label: string };

const NON_VALUE_TYPES = new Set(['section_header', 'instruction_text']);

function defaultsFromSchema(schema: InformationFormSchema): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const { field } of flattenFields(schema)) {
    if (!NON_VALUE_TYPES.has(field.type)) out[field.key] = Boolean(field.required);
  }
  return out;
}

function applyOverrides(
  schema: InformationFormSchema,
  overrides: Record<string, boolean>,
): InformationFormSchema {
  const clone = structuredClone(schema);
  for (const { field } of flattenFields(clone)) {
    if (field.key in overrides) field.required = overrides[field.key];
  }
  return clone;
}

export function PrLineRfqRequirementsDrawer({
  open,
  onClose,
  line,
  allLines,
  editable,
  initialApplyTo,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  line: PrLineOption | null;
  allLines: PrLineOption[];
  editable: boolean;
  /** Preselect these lines in "apply to other items" (bulk configure from PR detail). */
  initialApplyTo?: string[];
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const { message } = AntApp.useApp();

  const [loading, setLoading] = useState(false);
  const [existing, setExisting] = useState<PrLineRequirement[]>([]);
  const [templates, setTemplates] = useState<InformationTemplate[]>([]);
  const [templateNameById, setTemplateNameById] = useState<Record<string, string>>({});
  const [versionLabelById, setVersionLabelById] = useState<Record<string, string>>({});

  const [selectedTemplateId, setSelectedTemplateId] = useState<string | undefined>(undefined);
  const [templateDetail, setTemplateDetail] = useState<InformationTemplate | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState<string | undefined>(undefined);
  const [level, setLevel] = useState<RfqRequirementLevel>('required');
  const [instructions, setInstructions] = useState('');
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [applyTo, setApplyTo] = useState<string[]>([]);
  const [copyFromLineId, setCopyFromLineId] = useState<string | undefined>(undefined);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, unknown>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadExisting = useCallback(
    async (lineId: string) => {
      const rows = await api.listPrLineRequirements(lineId);
      setExisting(rows);
      return rows;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const loadAll = useCallback(
    async (lineId: string) => {
      setLoading(true);
      try {
        const [rows, tplRes] = await Promise.all([
          api.listPrLineRequirements(lineId),
          api.listTemplates({ templateType: 'rfq_pr_item_requirement', page: 1, limit: 100 }),
        ]);
        setExisting(rows);
        setTemplates(tplRes.data);
        const names: Record<string, string> = {};
        for (const tpl of tplRes.data) names[tpl.id] = tpl.name;
        setTemplateNameById(names);
        // Resolve version numbers for already-configured requirements.
        const templateIds = [...new Set(rows.map((r) => r.templateId))];
        const labels: Record<string, string> = {};
        await Promise.all(
          templateIds.map(async (tid) => {
            try {
              const detail = await api.getTemplate(tid);
              for (const v of detail.versions ?? []) labels[v.id] = `v${v.versionNumber}`;
            } catch { /* name fallback stays */ }
          }),
        );
        setVersionLabelById(labels);
      } catch (err) {
        message.error(err instanceof Error ? err.message : 'Load failed');
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    if (!open || !line) return;
    setSelectedTemplateId(undefined);
    setTemplateDetail(null);
    setSelectedVersionId(undefined);
    setLevel('required');
    setInstructions('');
    setOverrides({});
    setApplyTo(initialApplyTo ?? []);
    setCopyFromLineId(undefined);
    setPreviewAnswers({});
    setEditingId(null);
    void loadAll(line.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, line?.id]);

  const publishedTemplates = useMemo(
    () =>
      templates.filter(
        (tpl) => tpl.status === 'published' || tpl.currentVersionStatus === 'published',
      ),
    [templates],
  );

  const publishedVersions = useMemo(
    () => (templateDetail?.versions ?? []).filter((v) => v.status === 'published'),
    [templateDetail],
  );

  const selectedVersion = useMemo(
    () => publishedVersions.find((v) => v.id === selectedVersionId) ?? null,
    [publishedVersions, selectedVersionId],
  );

  const previewSchema = useMemo(
    () => (selectedVersion ? applyOverrides(selectedVersion.schema, overrides) : null),
    [selectedVersion, overrides],
  );

  const loadTemplateDetail = async (templateId: string, preferredVersionId?: string) => {
    setDetailLoading(true);
    try {
      const detail = await api.getTemplate(templateId);
      setTemplateDetail(detail);
      const versions = (detail.versions ?? []).filter((v) => v.status === 'published');
      const pick =
        versions.find((v) => v.id === preferredVersionId) ??
        versions.find((v) => v.id === detail.currentVersionId) ??
        versions[0];
      setSelectedVersionId(pick?.id);
      return { detail, pick };
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Load failed');
      return { detail: null, pick: undefined };
    } finally {
      setDetailLoading(false);
    }
  };

  const onTemplateChange = async (templateId: string) => {
    setSelectedTemplateId(templateId);
    setEditingId(null);
    setPreviewAnswers({});
    const { pick } = await loadTemplateDetail(templateId);
    setOverrides(pick ? defaultsFromSchema(pick.schema) : {});
  };

  const onVersionChange = (versionId: string) => {
    setSelectedVersionId(versionId);
    setPreviewAnswers({});
    const version = publishedVersions.find((v) => v.id === versionId);
    if (version) setOverrides(defaultsFromSchema(version.schema));
  };

  const startEdit = async (req: PrLineRequirement) => {
    setEditingId(req.id);
    setLevel(req.requirementLevel);
    setInstructions(req.buyerInstructions ?? '');
    setSelectedTemplateId(req.templateId);
    setPreviewAnswers({});
    const { pick } = await loadTemplateDetail(req.templateId, req.templateVersionId);
    if (pick) {
      const merged = defaultsFromSchema(pick.schema);
      for (const [key, value] of Object.entries(req.fieldOverrides ?? {})) {
        if (typeof value?.required === 'boolean') merged[key] = value.required;
      }
      setOverrides(merged);
    }
  };

  const resetForm = () => {
    setSelectedTemplateId(undefined);
    setTemplateDetail(null);
    setSelectedVersionId(undefined);
    setLevel('required');
    setInstructions('');
    setOverrides({});
    setApplyTo([]);
    setPreviewAnswers({});
    setEditingId(null);
  };

  const buildOverridePayload = (): FieldOverrides | undefined => {
    if (!selectedVersion) return undefined;
    const out: FieldOverrides = {};
    for (const { field } of flattenFields(selectedVersion.schema)) {
      if (NON_VALUE_TYPES.has(field.type)) continue;
      const current = overrides[field.key];
      if (current !== undefined && current !== Boolean(field.required)) {
        out[field.key] = { required: current };
      }
    }
    return Object.keys(out).length ? out : undefined;
  };

  const save = async () => {
    if (!line || !selectedTemplateId || !selectedVersionId) {
      message.warning(t('infoSurvey.rfq.selectTemplateFirst'));
      return;
    }
    setBusy(true);
    try {
      const fieldOverrides = buildOverridePayload();
      await api.upsertPrRequirement({
        lineId: line.id,
        body: {
          templateId: selectedTemplateId,
          templateVersionId: selectedVersionId,
          requirementLevel: level,
          buyerInstructions: instructions.trim() || undefined,
          fieldOverrides,
        },
      });
      if (applyTo.length) {
        const res = await api.applyPrRequirements({
          purchaseRequisitionLineIds: applyTo,
          templateVersionId: selectedVersionId,
          requirementLevel: level,
          buyerInstructions: instructions.trim() || undefined,
          fieldOverrides,
        });
        if (res.failed.length) {
          message.warning(
            `${t('infoSurvey.rfq.applyFailed')}: ${res.failed.map((f) => f.message).join('; ')}`,
          );
        }
      }
      message.success(t('common.saved'));
      resetForm();
      if (line) await loadAll(line.id);
      onChanged();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (req: PrLineRequirement) => {
    if (!line) return;
    setBusy(true);
    try {
      await api.removePrRequirement({ lineId: line.id, reqId: req.id });
      message.success(t('common.saved'));
      if (editingId === req.id) resetForm();
      await loadExisting(line.id);
      onChanged();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  };

  const copyFrom = async () => {
    if (!line || !copyFromLineId) return;
    setBusy(true);
    try {
      const res = await api.copyPrRequirements({
        fromPurchaseRequisitionLineId: copyFromLineId,
        toPurchaseRequisitionLineIds: [line.id],
      });
      message.success(`${t('infoSurvey.rfq.copied')} (${res.copied})`);
      await loadAll(line.id);
      onChanged();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Copy failed');
    } finally {
      setBusy(false);
    }
  };

  const otherLines = allLines.filter((l) => l.id !== line?.id);
  const fieldsForOverrides = selectedVersion
    ? flattenFields(selectedVersion.schema).filter(({ field }) => !NON_VALUE_TYPES.has(field.type))
    : [];

  return (
    <Drawer
      title={t('infoSurvey.rfq.drawerTitle')}
      open={open}
      onClose={onClose}
      width={900}
      destroyOnHidden
    >
      {!line ? null : (
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <Descriptions size="small" column={2} bordered>
            <Descriptions.Item label="#">{line.lineNumber}</Descriptions.Item>
            <Descriptions.Item label={t('infoSurvey.rfq.item')}>{line.label}</Descriptions.Item>
          </Descriptions>

          {!editable ? (
            <Alert type="info" showIcon message={t('infoSurvey.rfq.draftOnlyHint')} />
          ) : null}

          <div>
            <Typography.Title level={5} style={{ marginTop: 0 }}>
              {t('infoSurvey.rfq.drawerTitle')} ({existing.length})
            </Typography.Title>
            {loading ? (
              <Skeleton active paragraph={{ rows: 3 }} />
            ) : existing.length ? (
              <Space direction="vertical" style={{ width: '100%' }} size="small">
                {existing.map((req) => (
                  <div
                    key={req.id}
                    style={{
                      border: '1px solid #f0f0f0',
                      borderRadius: 8,
                      padding: '10px 12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Space direction="vertical" size={2}>
                      <Space wrap>
                        <Typography.Text strong>
                          {templateNameById[req.templateId] ?? req.templateId.slice(0, 8)}
                        </Typography.Text>
                        <Tag>{versionLabelById[req.templateVersionId] ?? req.templateVersionId.slice(0, 8)}</Tag>
                        <RequirementLevelTag level={req.requirementLevel} />
                      </Space>
                      {req.buyerInstructions ? (
                        <Typography.Text type="secondary">{req.buyerInstructions}</Typography.Text>
                      ) : null}
                    </Space>
                    {editable ? (
                      <Space>
                        <Button
                          size="small"
                          icon={<EditOutlined />}
                          onClick={() => void startEdit(req)}
                        >
                          {t('common.edit')}
                        </Button>
                        <Popconfirm
                          title={t('infoSurvey.rfq.removeRequirement')}
                          onConfirm={() => void remove(req)}
                        >
                          <Button size="small" danger icon={<DeleteOutlined />}>
                            {t('infoSurvey.rfq.removeRequirement')}
                          </Button>
                        </Popconfirm>
                      </Space>
                    ) : null}
                  </div>
                ))}
              </Space>
            ) : (
              <Typography.Text type="secondary">{t('infoSurvey.rfq.notConfigured')}</Typography.Text>
            )}
          </div>

          {editable ? (
            <>
              <div>
                <Typography.Title level={5} style={{ marginTop: 0 }}>
                  {editingId ? t('infoSurvey.rfq.editRequirement') : t('infoSurvey.rfq.addRequirement')}
                </Typography.Title>
                {publishedTemplates.length === 0 && !loading ? (
                  <Alert type="warning" showIcon message={t('infoSurvey.rfq.noPublishedTemplates')} />
                ) : (
                  <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                    <div>
                      <Typography.Text strong>{t('infoSurvey.rfq.template')}</Typography.Text>
                      <Select
                        showSearch
                        optionFilterProp="label"
                        style={{ width: '100%', marginTop: 6 }}
                        placeholder={t('infoSurvey.rfq.template')}
                        value={selectedTemplateId}
                        loading={detailLoading}
                        options={publishedTemplates.map((tpl) => ({
                          value: tpl.id,
                          label: `${tpl.name} (${tpl.code})`,
                        }))}
                        onChange={(v) => void onTemplateChange(v)}
                      />
                    </div>
                    <div>
                      <Typography.Text strong>{t('infoSurvey.rfq.version')}</Typography.Text>
                      <Select
                        style={{ width: '100%', marginTop: 6 }}
                        placeholder={t('infoSurvey.rfq.version')}
                        value={selectedVersionId}
                        loading={detailLoading}
                        disabled={!selectedTemplateId}
                        options={publishedVersions.map((v) => ({
                          value: v.id,
                          label: `v${v.versionNumber}`,
                        }))}
                        onChange={onVersionChange}
                      />
                    </div>
                    <div>
                      <Typography.Text strong>{t('infoSurvey.rfq.level')}</Typography.Text>
                      <div style={{ marginTop: 6 }}>
                        <Radio.Group value={level} onChange={(e) => setLevel(e.target.value)}>
                          <Radio value="required">{t('infoSurvey.rfq.requiredLevel')}</Radio>
                          <Radio value="optional">{t('infoSurvey.rfq.optionalLevel')}</Radio>
                        </Radio.Group>
                      </div>
                    </div>
                    <div>
                      <Typography.Text strong>{t('infoSurvey.rfq.instructions')}</Typography.Text>
                      <Input.TextArea
                        rows={3}
                        style={{ marginTop: 6 }}
                        placeholder={t('infoSurvey.rfq.instructionsPh')}
                        value={instructions}
                        onChange={(e) => setInstructions(e.target.value)}
                      />
                    </div>

                    {fieldsForOverrides.length ? (
                      <div>
                        <Typography.Text strong>{t('infoSurvey.rfq.fieldRequirements')}</Typography.Text>
                        <Space direction="vertical" size={6} style={{ width: '100%', marginTop: 8 }}>
                          {fieldsForOverrides.map(({ section, field }) => (
                            <div
                              key={field.key}
                              style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}
                            >
                              <Space wrap size={6}>
                                <Typography.Text>{field.label}</Typography.Text>
                                <Tag>{field.type}</Tag>
                                <Typography.Text type="secondary">{section.title}</Typography.Text>
                              </Space>
                              <Switch
                                checked={Boolean(overrides[field.key])}
                                checkedChildren={t('infoSurvey.rfq.requiredLevel')}
                                unCheckedChildren={t('infoSurvey.rfq.optionalLevel')}
                                onChange={(checked) =>
                                  setOverrides((prev) => ({ ...prev, [field.key]: checked }))
                                }
                              />
                            </div>
                          ))}
                        </Space>
                      </div>
                    ) : null}

                    {otherLines.length ? (
                      <div>
                        <Typography.Text strong>{t('infoSurvey.rfq.applyToOthers')}</Typography.Text>
                        <div style={{ marginTop: 6 }}>
                          <Checkbox.Group
                            value={applyTo}
                            onChange={(values) => setApplyTo(values as string[])}
                            options={otherLines.map((l) => ({
                              value: l.id,
                              label: `#${l.lineNumber} ${l.label}`,
                            }))}
                          />
                        </div>
                      </div>
                    ) : null}

                    <Space wrap>
                      <Button type="primary" loading={busy} onClick={() => void save()}>
                        {t('common.save')}
                      </Button>
                      {editingId ? (
                        <Button onClick={resetForm}>{t('common.cancel')}</Button>
                      ) : null}
                    </Space>
                  </Space>
                )}
              </div>

              <div>
                <Typography.Title level={5} style={{ marginTop: 0 }}>
                  {t('infoSurvey.rfq.copyFrom')}
                </Typography.Title>
                <Space wrap>
                  <Select
                    style={{ width: 320 }}
                    placeholder={t('infoSurvey.rfq.copyFrom')}
                    value={copyFromLineId}
                    options={otherLines.map((l) => ({
                      value: l.id,
                      label: `#${l.lineNumber} ${l.label}`,
                    }))}
                    onChange={setCopyFromLineId}
                  />
                  <Button loading={busy} disabled={!copyFromLineId} onClick={() => void copyFrom()}>
                    {t('infoSurvey.rfq.copy')}
                  </Button>
                </Space>
              </div>
            </>
          ) : null}

          {previewSchema ? (
            <div>
              <Typography.Title level={5} style={{ marginTop: 0 }}>
                {t('infoSurvey.rfq.preview')}
              </Typography.Title>
              <DynamicFormRenderer
                schema={previewSchema}
                answers={previewAnswers}
                onChange={editable ? setPreviewAnswers : undefined}
                mode={editable ? 'edit' : 'readonly'}
              />
            </div>
          ) : null}
        </Space>
      )}
    </Drawer>
  );
}
