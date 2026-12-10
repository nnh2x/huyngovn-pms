import { useApprovalWorkflowsApi, APPROVAL_DOCUMENT_TYPES } from '../../api/approval-workflows';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { App as AntApp, Button, Flex, Form, Input, InputNumber, Select, Space, Typography } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import { Badge } from '../ui/Badge';
import { ApprovalDocumentType } from '../../types/enums';
import { useToken, MasterPanel, DataTable, MiniForm, SectionTitle } from './shared';

export function MasterDataApprovalWorkflowsPanel() {
  const { listApprovalWorkflows, createApprovalWorkflow, activateApprovalWorkflow, getApprovalWorkflow, newVersionApprovalWorkflow, matchApprovalWorkflow } = useApprovalWorkflowsApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listApprovalWorkflows>>>([]);
  const [name, setName] = useState('');
  const [documentType, setDocumentType] =
    useState<ApprovalDocumentType>(ApprovalDocumentType.PurchaseRequisition);
  const [steps, setSteps] = useState([{ stepIndex: 1, approverRole: 'buyer' }]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof getApprovalWorkflow>> | null>(
    null,
  );
  const [matchAmount, setMatchAmount] = useState('1000.00');
  const [matchResult, setMatchResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      setRows(await listApprovalWorkflows());
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  useEffect(() => {
    if (!token || !detailId) {
      setDetail(null);
      return;
    }
    void getApprovalWorkflow(detailId)
      .then(setDetail)
      .catch((e) => setError(String(e)));
  }, [token, detailId]);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createApprovalWorkflow({
        documentType,
        name: name.trim(),
        steps: steps.map((s) => ({
          stepIndex: s.stepIndex,
          approverRole: s.approverRole.trim(),
        })),
      });
      setName('');
      setSteps([{ stepIndex: 1, approverRole: 'buyer' }]);
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function activate(id: string): Promise<void> {
    if (!token) return;
    setBusy(true);
    try {
      await activateApprovalWorkflow(id);
      message.success(t('common.updatedSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Activate failed');
    } finally {
      setBusy(false);
    }
  }

  async function bumpVersion(id: string): Promise<void> {
    if (!token) return;
    setBusy(true);
    try {
      await newVersionApprovalWorkflow(id);
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'New version failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title={t('master.workflows')} error={error}>
      <DataTable
        headers={['Document', 'Name', 'Ver', 'Status', 'Actions']}
        loading={loading}
        rows={rows.map((r) => [
          r.documentType.replace(/_/g, ' '),
          r.name,
          String(r.version),
          <Badge key={r.id} status={r.status} />,
          <Space key={`${r.id}-actions`} wrap size="small">
            <Button type="default" onClick={() => setDetailId(r.id)}>
              Steps
            </Button>
            {r.status === 'draft' ? (
              <Button type="primary" disabled={busy} onClick={() => void activate(r.id)}>
                Activate
              </Button>
            ) : null}
            {r.status === 'active' || r.status === 'retired' ? (
              <Button type="default" disabled={busy} onClick={() => void bumpVersion(r.id)}>
                New version
              </Button>
            ) : null}
          </Space>,
        ])}
      />
      {detail ? (
        <Typography.Text type="secondary" style={{ marginTop: '0.75rem' }}>
          Steps for v{detail.version}:{' '}
          {detail.steps
            .sort((a, b) => a.stepIndex - b.stepIndex)
            .map((s) => `${s.stepIndex}:${s.approverRole}`)
            .join(' → ')}
        </Typography.Text>
      ) : null}
      <MiniForm onSubmit={submit} busy={busy}>
        <Form.Item label="Document type" style={{ marginBottom: 0 }}>
          <Select
            value={documentType}
            onChange={(v) => setDocumentType(v as ApprovalDocumentType)}
            style={{ minWidth: 200 }}
            options={APPROVAL_DOCUMENT_TYPES.map((d) => ({ value: d, label: d.replace(/_/g, ' ') }))}
          />
        </Form.Item>
        <Form.Item label={t('master.field.workflowName')} required style={{ marginBottom: 0 }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 160 }} />
        </Form.Item>
        {steps.map((step, idx) => (
          <Flex key={idx} gap="small" wrap="wrap" align="flex-end" style={{ width: '100%' }}>
            <Form.Item label={t('approvals.col.step')} style={{ marginBottom: 0 }}>
              <InputNumber min={1} value={step.stepIndex} onChange={(v) => { const next = [...steps]; next[idx] = { ...next[idx], stepIndex: v ?? 1 }; setSteps(next); }} />
            </Form.Item>
            <Form.Item label={t('master.field.approverRole')} required style={{ marginBottom: 0 }}>
              <Input value={step.approverRole} onChange={(e) => { const next = [...steps]; next[idx] = { ...next[idx], approverRole: e.target.value }; setSteps(next); }} required style={{ minWidth: 140 }} />
            </Form.Item>
          </Flex>
        ))}
        <Button
          type="default"
          onClick={() =>
            setSteps((s) => [...s, { stepIndex: s.length + 1, approverRole: 'buyer' }])
          }
        >
          + Step
        </Button>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Create draft</Button>
      </MiniForm>
      <SectionTitle>Match tester</SectionTitle>
      <MiniForm
        onSubmit={async (e) => {
          e.preventDefault();
          if (!token) return;
          setBusy(true);
          try {
            const hit = await matchApprovalWorkflow({
              documentType,
              amount: matchAmount.trim(),
            });
            setMatchResult(hit ? `${hit.name} v${hit.version}` : 'No matching workflow');
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Match failed');
          } finally {
            setBusy(false);
          }
        }}
        busy={busy}
      >
        <Form.Item label={t('master.field.amount')} style={{ marginBottom: 0 }}>
          <Input value={matchAmount} onChange={(e) => setMatchAmount(e.target.value)} style={{ minWidth: 140 }} />
        </Form.Item>
        <Button type="default" htmlType="submit" disabled={busy}>Run match</Button>
        {matchResult ? <Typography.Text type="secondary">Result: {matchResult}</Typography.Text> : null}
      </MiniForm>
    </MasterPanel>
  );
}
