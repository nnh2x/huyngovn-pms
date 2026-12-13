import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Button, Card, Collapse, Modal, Popconfirm, Progress, Space, Spin, Tag, Typography, message,
} from 'antd';
import { ArrowLeftOutlined, HistoryOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useInformationSurveyApi } from '../../../api/information-survey';
import { DynamicFormRenderer } from '../../../components/information-survey/DynamicFormRenderer';
import { PageHeader } from '../../../components/ui/PageHeader';
import { useI18n } from '../../../i18n/LocaleProvider';
import { requestTypeLabel } from './shared';
import type {
  InformationAttachment, InformationResponseVersion, MyAssignmentDetail,
} from '../../../types/information-survey';
import { formatDate } from '../../../utils/format';
import { computeProgressClient, flattenFields, validateAnswersClient } from '../../../utils/dynamic-form';
import { InformationStatusTag } from './shared';

export function InformationResponsePage() {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const assignmentId = params.id ?? '';
  const isSupplier = location.pathname.startsWith('/supplier');
  const backPath = isSupplier ? '/supplier/information-survey' : '/buyer/information-survey/my-assignments';

  const [detail, setDetail] = useState<MyAssignmentDetail | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [rowVersion, setRowVersion] = useState<number | undefined>(undefined);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [attachmentsByField, setAttachmentsByField] = useState<Record<string, InformationAttachment[]>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [historyVersions, setHistoryVersions] = useState<InformationResponseVersion[]>([]);
  const [historyOpenFor, setHistoryOpenFor] = useState<InformationResponseVersion | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const editable = detail ? ['pending', 'draft', 'revision_required'].includes(detail.assignment.status) : false;

  const load = useCallback(async () => {
    try {
      const d = await api.getMyAssignment(assignmentId);
      setDetail(d);
      setAnswers(d.answers ?? {});
      setRowVersion(d.rowVersion);
      const byField: Record<string, InformationAttachment[]> = {};
      for (const a of d.attachments) {
        if (a.fieldKey) byField[a.fieldKey] = [...(byField[a.fieldKey] ?? []), a];
      }
      setAttachmentsByField(byField);
      setDirty(false);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to load assignment');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) { e.preventDefault(); e.returnValue = ''; }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const attachmentCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [k, v] of Object.entries(attachmentsByField)) counts[k] = v.length;
    return counts;
  }, [attachmentsByField]);

  const progress = useMemo(() => {
    if (!detail) return 0;
    if (!editable) return 100;
    return computeProgressClient(detail.schema, answers, attachmentCounts);
  }, [detail, answers, attachmentCounts, editable]);

  const saveDraft = useCallback(async (silent = false) => {
    if (!detail || !editable) return;
    setSaving(true);
    try {
      const res = await api.saveDraft({ id: assignmentId, answers: answersRef.current, expectedRowVersion: rowVersion });
      setRowVersion(res.rowVersion);
      setDirty(false);
      if (!silent) message.success(`Draft saved (${res.progress}% complete)`);
    } catch (err) {
      if (!silent) message.error(err instanceof Error ? err.message : 'Save failed');
      else if (err instanceof Error && err.message.includes('another session')) {
        message.warning('This response changed in another session — reload the page before continuing.');
      }
    } finally { setSaving(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId, detail, editable, rowVersion]);

  const onChange = (next: Record<string, unknown>) => {
    setAnswers(next);
    setDirty(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    // Debounced auto-save; manual Save remains available and submit always saves current state.
    saveTimer.current = setTimeout(() => void saveDraft(true), 1800);
  };

  const submit = async () => {
    if (!detail) return;
    const errors = validateAnswersClient(detail.schema, answers, attachmentCounts);
    setFieldErrors(errors);
    const firstKey = Object.keys(errors)[0];
    if (firstKey) {
      message.error(`${Object.keys(errors).length} field(s) need attention — highlighted below.`);
      document.getElementById(`field-${firstKey}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSubmitting(true);
    try {
      await api.submitResponse({ id: assignmentId, answers, expectedRowVersion: rowVersion });
      message.success(t('infoSurvey.toast.responseSubmitted'));
      setDirty(false);
      void load();
      navigate(backPath);
    } catch (err) {
      // Keep the user's entered data intact on API errors (spec: preserve input).
      message.error(err instanceof Error ? err.message : 'Submit failed');
    } finally { setSubmitting(false); }
  };

  const loadHistory = async () => {
    try {
      const h = await api.getMyAssignmentHistory(assignmentId);
      setHistoryVersions(h.versions ?? []);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to load history');
    }
  };

  if (!detail) return <Spin />;

  const revisionFields = detail.feedback.revisionFieldKeys ?? [];
  const requiredFields = flattenFields(detail.schema).filter(({ field }) => field.required).map(({ field }) => field.label);

  return (
    <div>
      <PageHeader
        title={`${detail.request.requestCode} — ${detail.request.title}`}
        description={detail.request.purpose ?? detail.request.description ?? ''}
        back={() => navigate(backPath)}
        status={<InformationStatusTag status={detail.assignment.isOverdue ? 'overdue' : detail.assignment.status} />}
        actions={editable ? (
          <Space>
            <Button icon={<SaveOutlined />} loading={saving} onClick={() => void saveDraft()}>{t('infoSurvey.builder.saveDraft')}</Button>
            <Popconfirm title={t('infoSurvey.response.submitConfirm')} onConfirm={() => void submit()}>
              <Button type="primary" icon={<SendOutlined />} loading={submitting}>{t('infoSurvey.response.submit')}</Button>
            </Popconfirm>
          </Space>
        ) : undefined}
      />

      <Space wrap style={{ marginBottom: 12 }}>
        <Tag>{requestTypeLabel(t, detail.request.requestType)}</Tag>
        <Tag color={detail.request.dueDate && new Date(detail.request.dueDate).getTime() < Date.now() && editable ? 'red' : 'default'}>
          {t('infoSurvey.response.due')} {detail.request.dueDate ? formatDate(detail.request.dueDate) : '—'}
        </Tag>
        {dirty ? <Tag color="orange">{t('infoSurvey.response.unsaved')}</Tag> : <Tag color="green">{t('infoSurvey.response.saved')}</Tag>}
        <Typography.Text type="secondary">{t('infoSurvey.response.completionHint')}</Typography.Text>
      </Space>
      <Progress percent={progress} style={{ marginBottom: 12 }} />

      {detail.assignment.status === 'revision_required' || revisionFields.length ? (
        <Alert
          type="warning" showIcon style={{ marginBottom: 12 }}
          message={t('infoSurvey.response.revisionRequired')}
          description={detail.feedback.overallComment ?? t('infoSurvey.response.revisionDefault')}
        />
      ) : null}
      {detail.feedback.comments.length ? (
        <Card size="small" title={t('infoSurvey.response.feedback')} style={{ marginBottom: 12 }}>
          {detail.feedback.comments.map((c) => (
            <div key={c.id} style={{ marginBottom: 6 }}>
              {c.fieldKey ? <Tag>{c.fieldKey}</Tag> : null}
              <Typography.Text>{c.body}</Typography.Text>
            </div>
          ))}
        </Card>
      ) : null}
      {!detail.assignment.status || detail.assignment.status === 'submitted' || detail.assignment.status === 'accepted' || detail.assignment.status === 'rejected' ? (
        <Alert type="info" showIcon style={{ marginBottom: 12 }} message={`${t('status.' + detail.assignment.status as never)} — ${t('infoSurvey.response.locked')}`} />
      ) : null}

      <Card size="small" title={t('infoSurvey.response.formTitle')}>
        <DynamicFormRenderer
          schema={detail.schema}
          answers={answers}
          onChange={editable ? onChange : undefined}
          mode={editable ? 'edit' : 'readonly'}
          disabled={!editable}
          fieldErrors={fieldErrors}
          highlightFields={revisionFields}
          assignmentId={editable ? assignmentId : undefined}
          tenantId={detail.assignment.tenantId}
          attachmentsByField={attachmentsByField}
          onAttachmentsChanged={(fieldKey, next) => { setAttachmentsByField((m) => ({ ...m, [fieldKey]: next })); setDirty(true); }}
          onRemoveAttachment={async (a) => {
            try {
              await api.removeAttachment(a.id);
              setAttachmentsByField((m) => ({ ...m, [a.fieldKey ?? '']: (m[a.fieldKey ?? ''] ?? []).filter((x) => x.id !== a.id) }));
              setDirty(true);
            } catch (err) { message.error(err instanceof Error ? err.message : 'Remove failed'); }
          }}
        />
      </Card>

      <Collapse
        style={{ marginTop: 12 }}
        items={[
          {
            key: 'required',
            label: `${t('infoSurvey.response.requiredFields')} (${requiredFields.length})`,
            children: <Typography.Text>{requiredFields.join(', ') || 'None'}</Typography.Text>,
          },
          {
            key: 'history',
            label: t('infoSurvey.response.history'),
            children: (
              <div>
                <Button size="small" icon={<HistoryOutlined />} onClick={() => void loadHistory()}>{t('infoSurvey.response.loadVersions')}</Button>
                {historyVersions.map((v) => (
                  <div key={v.id} style={{ marginTop: 8 }}>
                    <Space>
                      <Typography.Text strong>v{v.versionNumber}</Typography.Text>
                      <Typography.Text type="secondary">{formatDate(v.submittedAt)}{v.changeReason ? ` — ${v.changeReason}` : ''}</Typography.Text>
                      <Button type="link" size="small" onClick={() => setHistoryOpenFor(v)}>{t('infoSurvey.response.viewAnswers')}</Button>
                    </Space>
                  </div>
                ))}
                {!historyVersions.length ? <Typography.Text type="secondary" style={{ marginLeft: 8 }}>{t('infoSurvey.response.noVersions')}</Typography.Text> : null}
              </div>
            ),
          },
        ]}
      />
      <Button icon={<ArrowLeftOutlined />} style={{ marginTop: 12 }} onClick={() => navigate(backPath)}>{t('infoSurvey.response.backToList')}</Button>

      <Modal title={historyOpenFor ? `Response v${historyOpenFor.versionNumber}` : ''} open={Boolean(historyOpenFor)} onCancel={() => setHistoryOpenFor(null)} footer={null} width={860} destroyOnHidden>
        {historyOpenFor ? (
          <DynamicFormRenderer schema={detail.schema} answers={historyOpenFor.answers} mode="readonly" />
        ) : null}
      </Modal>
    </div>
  );
}
