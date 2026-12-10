import { useApprovalWorkflowsApi, APPROVAL_DOCUMENT_TYPES } from '../../api/approval-workflows';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Alert,
  App as AntApp,
  Button,
  Col,
  Divider,
  Drawer,
  Flex,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useI18n } from '../../i18n/LocaleProvider';
import type { MessageKey } from '../../i18n/messages';
import { Badge } from '../ui/Badge';
import { EnterpriseTable } from '../ui/EnterpriseTable';
import { ApprovalDocumentType } from '../../types/enums';
import { useToken, MasterPanel, SectionTitle } from './shared';

type WorkflowRow = Awaited<ReturnType<ReturnType<typeof useApprovalWorkflowsApi>['listApprovalWorkflows']>>[number];

const DOC_LABEL_KEYS: Record<string, MessageKey> = {
  purchase_requisition: 'docType.purchase_requisition',
  purchase_order: 'docType.purchase_order',
};

/**
 * Approval-workflow master data — template-style sections inside one
 * panel: typed table, step detail in a Drawer, create form on a proper
 * grid, and the match tester as its own block with an Alert result.
 * All API calls and state logic are unchanged from the previous layout.
 */
export function MasterDataApprovalWorkflowsPanel() {
  const { listApprovalWorkflows, createApprovalWorkflow, activateApprovalWorkflow, getApprovalWorkflow, newVersionApprovalWorkflow, matchApprovalWorkflow } = useApprovalWorkflowsApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<WorkflowRow[]>([]);
  const [name, setName] = useState('');
  const [documentType, setDocumentType] =
    useState<ApprovalDocumentType>(ApprovalDocumentType.PurchaseRequisition);
  const [steps, setSteps] = useState([{ stepIndex: 1, approverRole: 'buyer' }]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof getApprovalWorkflow>> | null>(
    null,
  );
  const [matchAmount, setMatchAmount] = useState('1000.00');
  const [matchResult, setMatchResult] = useState<{ matched: boolean; text: string } | null>(null);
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
  }, [token, listApprovalWorkflows]);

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
  }, [token, detailId, getApprovalWorkflow]);

  const docLabel = (value: string) => {
    const key = DOC_LABEL_KEYS[value];
    return key ? t(key) : value.replace(/_/g, ' ');
  };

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

  async function runMatch(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      const hit = await matchApprovalWorkflow({
        documentType,
        amount: matchAmount.trim(),
      });
      setMatchResult(
        hit
          ? { matched: true, text: `${hit.name} · v${hit.version}` }
          : { matched: false, text: t('workflows.noMatch') },
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Match failed');
    } finally {
      setBusy(false);
    }
  }

  const columns: ColumnsType<WorkflowRow> = [
    {
      title: t('workflows.documentType'),
      dataIndex: 'documentType',
      key: 'documentType',
      width: 190,
      render: (value: string) => docLabel(value),
    },
    {
      title: t('master.field.name'),
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
    },
    {
      title: t('workflows.col.version'),
      dataIndex: 'version',
      key: 'version',
      width: 100,
      align: 'center',
      render: (value: number) => `v${value}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (value: string) => <Badge status={value} />,
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 250,
      align: 'right',
      render: (_, record) => (
        <Space size="small">
          <Button size="small" onClick={() => setDetailId(record.id)}>
            {t('workflows.stepsView')}
          </Button>
          {record.status === 'draft' ? (
            <Button
              size="small"
              type="primary"
              disabled={busy}
              onClick={() => void activate(record.id)}
            >
              {t('workflows.activate')}
            </Button>
          ) : null}
          {record.status === 'active' || record.status === 'retired' ? (
            <Button
              size="small"
              disabled={busy}
              onClick={() => void bumpVersion(record.id)}
            >
              {t('workflows.newVersion')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  const sortedDetailSteps = detail
    ? [...detail.steps].sort((a, b) => a.stepIndex - b.stepIndex)
    : [];

  return (
    <MasterPanel title={t('master.workflows')} error={error}>
      <EnterpriseTable<WorkflowRow>
        loading={loading}
        columns={columns}
        dataSource={rows}
        rowKey="id"
        pagination={rows.length > 20 ? { pageSize: 20 } : false}
        size="small"
        scroll={{ x: undefined }}
        emptyText={t('master.empty')}
      />

      <Divider />
      <SectionTitle>{t('workflows.createTitle')}</SectionTitle>
      <form onSubmit={(e) => void submit(e)}>
        <Form layout="vertical" component={false}>
          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item label={t('workflows.documentType')}>
                <Select
                  value={documentType}
                  onChange={(v) => setDocumentType(v as ApprovalDocumentType)}
                  style={{ width: '100%' }}
                  options={APPROVAL_DOCUMENT_TYPES.map((d) => ({
                    value: d,
                    label: docLabel(d),
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={16}>
              <Form.Item label={t('master.field.workflowName')} required>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder={t('master.field.workflowName')}
                />
              </Form.Item>
            </Col>
          </Row>

          {steps.map((step, idx) => (
            <Flex key={idx} gap="middle" align="flex-end" wrap="wrap">
              <Form.Item label={t('approvals.col.step')}>
                <InputNumber
                  min={1}
                  style={{ width: 110 }}
                  value={step.stepIndex}
                  onChange={(v) => {
                    const next = [...steps];
                    next[idx] = { ...next[idx], stepIndex: v ?? 1 };
                    setSteps(next);
                  }}
                />
              </Form.Item>
              <Form.Item label={t('master.field.approverRole')} required style={{ flex: 1, minWidth: 180 }}>
                <Input
                  value={step.approverRole}
                  onChange={(e) => {
                    const next = [...steps];
                    next[idx] = { ...next[idx], approverRole: e.target.value };
                    setSteps(next);
                  }}
                  required
                />
              </Form.Item>
              <Form.Item label=" ">
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={t('workflows.removeStep')}
                  title={t('workflows.removeStep')}
                  disabled={steps.length <= 1}
                  onClick={() => setSteps(steps.filter((_, i) => i !== idx))}
                />
              </Form.Item>
            </Flex>
          ))}

          <Flex justify="space-between" wrap="wrap" gap="small">
            <Button
              type="dashed"
              icon={<PlusOutlined />}
              onClick={() =>
                setSteps((s) => [
                  ...s,
                  {
                    stepIndex: Math.max(0, ...s.map((x) => x.stepIndex)) + 1,
                    approverRole: 'buyer',
                  },
                ])
              }
            >
              {t('workflows.addStep')}
            </Button>
            <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>
              {t('workflows.createDraft')}
            </Button>
          </Flex>
        </Form>
      </form>

      <Divider />
      <SectionTitle>{t('workflows.matchTester')}</SectionTitle>
      <form onSubmit={(e) => void runMatch(e)}>
        <Form layout="vertical" component={false}>
          <Flex gap="middle" align="flex-end" wrap="wrap">
            <Form.Item label={t('master.field.amount')}>
              <Input
                value={matchAmount}
                onChange={(e) => setMatchAmount(e.target.value)}
                style={{ width: 180 }}
              />
            </Form.Item>
            <Form.Item label=" ">
              <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>
                {t('workflows.runMatch')}
              </Button>
            </Form.Item>
          </Flex>
        </Form>
      </form>
      {matchResult ? (
        <Alert
          style={{ marginTop: 16 }}
          showIcon
          type={matchResult.matched ? 'success' : 'info'}
          message={
            matchResult.matched
              ? `${t('workflows.matchResult')}: ${matchResult.text}`
              : matchResult.text
          }
        />
      ) : null}

      <Drawer
        title={
          detail
            ? `${t('workflows.stepsFor')} · ${detail.name} v${detail.version}`
            : t('workflows.stepsFor')
        }
        open={detailId != null && detail != null}
        onClose={() => {
          setDetailId(null);
          setDetail(null);
        }}
        width={400}
      >
        {detail ? (
          <>
            <Flex gap="small" wrap="wrap" style={{ marginBottom: 16 }}>
              <Tag>{docLabel(detail.documentType)}</Tag>
              <Badge status={detail.status} />
            </Flex>
            {sortedDetailSteps.length === 0 ? (
              <Typography.Text type="secondary">{t('common.empty')}</Typography.Text>
            ) : (
              <Flex vertical gap="small">
                {sortedDetailSteps.map((s, i) => (
                  <Flex key={i} align="center" gap="small">
                    <Tag color="processing">{s.stepIndex}</Tag>
                    <Typography.Text>{s.approverRole}</Typography.Text>
                  </Flex>
                ))}
              </Flex>
            )}
          </>
        ) : null}
      </Drawer>
    </MasterPanel>
  );
}
