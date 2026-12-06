import {
  useSourcingEventsApi,
} from '../../api/sourcing-events';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Divider,
  Form,
  Input,
  Space,
  Table,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';

import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/ui/PageHeader';
import type { EligiblePrLine } from '../../types/sourcing';
import { useI18n } from '../../i18n/LocaleProvider';

type LineDraft = EligiblePrLine & { selected: boolean; amount: string };

export function BuyerCreateRfqPage({
  eventType,
}: {
  eventType: 'rfq' | 'rfp';
}) {
  const { listEligiblePrLines, createSourcingEvent } = useSourcingEventsApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [prId, setPrId] = useState('');
  const [title, setTitle] = useState('');
  const [deadline, setDeadline] = useState('');
  const listPath = `/buyer/${eventType}`;
  const copy =
    eventType === 'rfq'
      ? {
          kicker: t('kicker.rfq'),
          title: t('rfq.newTitle'),
          desc: t('rfq.newDesc'),
          submit: t('rfq.create'),
        }
      : {
          kicker: t('kicker.rfp'),
          title: t('rfp.newTitle'),
          desc: t('rfp.newDesc'),
          submit: t('rfp.create'),
        };
  const [evaluationCriteria, setEvaluationCriteria] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadingLines, setLoadingLines] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function loadLines(): Promise<void> {
    if (!session?.token || !prId.trim()) return;
    setLoadingLines(true);
    setError(null);
    try {
      const rows = await listEligiblePrLines(prId.trim());
      setLines(
        rows.map((row) => ({
          ...row,
          selected: true,
          amount: row.remainingAmount,
        })),
      );
      if (rows.length === 0) {
        setError('No eligible lines on this approved PR (or already fully sourced).');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lines');
      setLines([]);
    } finally {
      setLoadingLines(false);
    }
  }

  async function onSubmit(): Promise<void> {
    if (!session?.token) return;
    const chosen = lines.filter((l) => l.selected);
    if (chosen.length === 0) {
      setError('Select at least one line.');
      return;
    }
    if (!title.trim() || !deadline) {
      setError('Title and response deadline are required.');
      return;
    }
    if (eventType === 'rfp' && !evaluationCriteria.trim()) {
      setError('Evaluation criteria is required for RFP.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const event = await createSourcingEvent({
        eventType,
        title: title.trim(),
        responseDeadline: new Date(deadline).toISOString(),
        idempotencyKey: crypto.randomUUID(),
        evaluationCriteria:
          eventType === 'rfp' ? evaluationCriteria.trim() : undefined,
        lines: chosen.map((l) => ({
          purchaseRequisitionLineId: l.purchaseRequisitionLineId,
          amount: l.amount,
        })),
      });
      void navigate(`${listPath}/${event.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setSubmitting(false);
    }
  }

  const lineColumns: TableColumnsType<LineDraft> = useMemo(
    () => [
      {
        title: '',
        key: 'selected',
        width: 48,
        render: (_, line) => (
          <Checkbox
            checked={line.selected}
            onChange={(e) =>
              setLines((prev) =>
                prev.map((r) =>
                  r.purchaseRequisitionLineId === line.purchaseRequisitionLineId
                    ? { ...r, selected: e.target.checked }
                    : r,
                ),
              )
            }
          />
        ),
      },
      { title: '#', dataIndex: 'lineNumber', width: 56 },
      { title: 'Line amount', dataIndex: 'lineAmount' },
      { title: 'Remaining', dataIndex: 'remainingAmount' },
      {
        title: 'Source amount',
        key: 'amount',
        render: (_, line) => (
          <Input
            value={line.amount}
            onChange={(e) =>
              setLines((prev) =>
                prev.map((r) =>
                  r.purchaseRequisitionLineId === line.purchaseRequisitionLineId
                    ? { ...r, amount: e.target.value }
                    : r,
                ),
              )
            }
            style={{ width: 128 }}
          />
        ),
      },
    ],
    [],
  );

  return (
    <div className="ws-form">
      <PageHeader
        kicker={copy.kicker}
        title={copy.title}
        description={copy.desc}
      />

      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}

      <Card variant="borderless">
        <Form layout="vertical" onFinish={() => void onSubmit()}>
          <Space align="start" wrap style={{ width: '100%' }}>
            <Form.Item label="Purchase requisition ID" required style={{ flex: 1, minWidth: 280 }}>
              <Input
                value={prId}
                onChange={(e) => setPrId(e.target.value)}
                placeholder="UUID from PR detail"
              />
            </Form.Item>
            <Form.Item label=" " colon={false}>
              <Button loading={loadingLines} onClick={() => void loadLines()}>
                Load eligible lines
              </Button>
            </Form.Item>
          </Space>

          <Divider />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 16,
            }}
          >
            <Form.Item label="Title" required>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </Form.Item>
            <Form.Item label="Response deadline" required>
              <Input
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </Form.Item>
          </div>

          {eventType === 'rfp' ? (
            <Form.Item label="Evaluation criteria" required>
              <Input.TextArea
                value={evaluationCriteria}
                onChange={(e) => setEvaluationCriteria(e.target.value)}
                rows={3}
              />
            </Form.Item>
          ) : null}

          {lines.length > 0 ? (
            <>
              <Typography.Title level={5}>Eligible lines</Typography.Title>
              <Table
                rowKey="purchaseRequisitionLineId"
                size="middle"
                pagination={false}
                columns={lineColumns}
                dataSource={lines}
                scroll={{ x: 'max-content' }}
              />
            </>
          ) : null}

          <div className="ws-form__actions">
            <Link to={listPath}>
              <Button>{t('common.cancel')}</Button>
            </Link>
            <Button
              type="primary"
              htmlType="submit"
              loading={submitting}
              disabled={lines.length === 0}
            >
              {copy.submit}
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
}