import {
  useBudgetAccountsApi,
} from '../../api/budget-accounts';
import {
  useItemsApi,
} from '../../api/items';
import {
  useFiscalApi,
  type FiscalPeriod,
} from '../../api/fiscal';
import {
  usePurchaseRequisitionsApi,
} from '../../api/purchase-requisitions';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Checkbox,
  Form,
  Input,
  Select,
  Space,
  Table,
} from 'antd';
import type { TableColumnsType } from 'antd';


import type { ItemMaster } from '../../types/item';


import { useAuth } from '../../context/AuthContext';
import { FormSection, FormWorkspace } from '../../components/layout/workspaces';
import { useI18n } from '../../i18n/LocaleProvider';

type LineDraft = {
  lineNumber: number;
  budgetAccountId: string;
  itemMasterId: string;
  amount: string;
  description: string;
};

export function BuyerCreatePurchaseRequisitionPage() {
  const { createPurchaseRequisition, submitPurchaseRequisition } = usePurchaseRequisitionsApi();
  const { listBudgetAccounts } = useBudgetAccountsApi();
  const { listFiscalYears } = useFiscalApi();
  const { listItems } = useItemsApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [periods, setPeriods] = useState<FiscalPeriod[]>([]);
  const [fiscalPeriodId, setFiscalPeriodId] = useState('');
  const [accounts, setAccounts] = useState<{ id: string; label: string }[]>(
    [],
  );
  const [title, setTitle] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([
    {
      lineNumber: 1,
      budgetAccountId: '',
      itemMasterId: '',
      amount: '1000.00',
      description: 'Line 1',
    },
  ]);

  useEffect(() => {
    if (!session?.token) return;
    void listItems()
      .then(setCatalogItems)
      .catch(() => setCatalogItems([]));
  }, [session?.token]);
  const [catalogItems, setCatalogItems] = useState<ItemMaster[]>([]);
  const [alsoSubmit, setAlsoSubmit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session?.token) return;
    void (async () => {
      try {
        const years = await listFiscalYears();
        const open = years.flatMap((y) =>
          y.periods.filter((p) => p.status === 'open'),
        );
        setPeriods(open);
        if (open[0]) setFiscalPeriodId(open[0].id);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load fiscal');
      }
    })();
  }, [session?.token]);

  useEffect(() => {
    if (!session?.token || !fiscalPeriodId) return;
    void (async () => {
      try {
        const rows = await listBudgetAccounts(fiscalPeriodId);
        setAccounts(
          rows.map((a) => ({
            id: a.id,
            label: `${a.code} — ${a.name}`,
          })),
        );
        if (rows[0]) {
          setLines((prev) =>
            prev.map((l) => ({
              ...l,
              budgetAccountId: l.budgetAccountId || rows[0]!.id,
            })),
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load budgets');
      }
    })();
  }, [session?.token, fiscalPeriodId]);

  function addLine(): void {
    setLines((prev) => [
      ...prev,
      {
        lineNumber: prev.length + 1,
        budgetAccountId: accounts[0]?.id ?? '',
        itemMasterId: '',
        amount: '500.00',
        description: `Line ${prev.length + 1}`,
      },
    ]);
  }

  function onItemPick(index: number, itemId: string): void {
    const item = catalogItems.find((i) => i.id === itemId);
    setLines((prev) =>
      prev.map((l, i) =>
        i === index
          ? {
              ...l,
              itemMasterId: itemId,
              description: item ? `${item.itemCode} — ${item.name}` : l.description,
            }
          : l,
      ),
    );
  }

  async function onSubmit(): Promise<void> {
    if (!session?.token || !fiscalPeriodId) return;
    if (lines.some((l) => !l.budgetAccountId || !l.amount)) {
      setError('Each line needs a budget account and amount.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let pr = await createPurchaseRequisition({
        fiscalPeriodId,
        title: title.trim() || undefined,
        lines: lines.map((l) => ({
          lineNumber: l.lineNumber,
          budgetAccountId: l.budgetAccountId,
          amount: l.amount,
          description: l.description.trim() || undefined,
          itemMasterId: l.itemMasterId || undefined,
        })),
      });
      if (alsoSubmit) {
        pr = await submitPurchaseRequisition(pr.id);
      }
      void navigate(`/buyer/purchase-requisitions/${pr.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setBusy(false);
    }
  }

  const activeCatalog = useMemo(
    () => catalogItems.filter((i) => i.status === 'active'),
    [catalogItems],
  );

  const lineColumns: TableColumnsType<LineDraft> = useMemo(
    () => [
      { title: '#', dataIndex: 'lineNumber', width: 56 },
      {
        title: 'Catalog item',
        key: 'item',
        width: 220,
        render: (_, line, index) => (
          <Select
            value={line.itemMasterId || undefined}
            onChange={(v) => onItemPick(index, v ?? '')}
            allowClear
            placeholder="Free text"
            options={[
              { value: '', label: '— Free text —' },
              ...activeCatalog.map((i) => ({
                value: i.id,
                label: `${i.itemCode} — ${i.name}`,
              })),
            ]}
            style={{ width: '100%' }}
          />
        ),
      },
      {
        title: 'Budget account',
        key: 'budget',
        width: 220,
        render: (_, line, index) => (
          <Select
            value={line.budgetAccountId || undefined}
            onChange={(v) =>
              setLines((prev) =>
                prev.map((r, i) =>
                  i === index ? { ...r, budgetAccountId: v } : r,
                ),
              )
            }
            options={accounts.map((a) => ({ value: a.id, label: a.label }))}
            style={{ width: '100%' }}
          />
        ),
      },
      {
        title: 'Amount',
        key: 'amount',
        width: 120,
        render: (_, line, index) => (
          <Input
            value={line.amount}
            onChange={(e) =>
              setLines((prev) =>
                prev.map((r, i) =>
                  i === index ? { ...r, amount: e.target.value } : r,
                ),
              )
            }
          />
        ),
      },
      {
        title: 'Description',
        key: 'description',
        render: (_, line, index) => (
          <Input
            value={line.description}
            onChange={(e) =>
              setLines((prev) =>
                prev.map((r, i) =>
                  i === index ? { ...r, description: e.target.value } : r,
                ),
              )
            }
          />
        ),
      },
    ],
    [accounts, activeCatalog],
  );

  return (
    <FormWorkspace
      kicker={t('kicker.buyer')}
      title={t('pr.newTitle')}
      description={t('pr.newDesc')}
      actions={
        <Link to="/buyer/master/items">
          <Button>{t('pr.catalog')}</Button>
        </Link>
      }
      alert={error ? <Alert type="error" message={error} showIcon /> : null}
    >
        <Form layout="vertical" onFinish={() => void onSubmit()}>
          <FormSection title={t('pr.header')}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: 16,
            }}
          >
            <Form.Item label="Fiscal period" required>
              <Select
                value={fiscalPeriodId || undefined}
                onChange={setFiscalPeriodId}
                options={periods.map((p) => ({
                  value: p.id,
                  label: `Period ${p.periodNumber} (${p.startDate} → ${p.endDate})`,
                }))}
              />
            </Form.Item>
            <Form.Item label="Title">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Optional"
              />
            </Form.Item>
          </div>
          </FormSection>

          <FormSection title={t('pr.lines')}>
          <Table
            rowKey="lineNumber"
            size="middle"
            pagination={false}
            columns={lineColumns}
            dataSource={lines}
            scroll={{ x: 'max-content' }}
          />
          <Button style={{ marginTop: 12 }} onClick={addLine}>
            {t('pr.addLine')}
          </Button>
          </FormSection>

          <div className="ws-form__actions">
            <Space wrap>
              <Link to="/buyer/purchase-requisitions">
                <Button>{t('common.cancel')}</Button>
              </Link>
              <Checkbox
                checked={alsoSubmit}
                onChange={(e) => setAlsoSubmit(e.target.checked)}
              >
                {t('pr.submitAfter')}
              </Checkbox>
            </Space>
            <Button
              type="primary"
              htmlType="submit"
              loading={busy}
              disabled={periods.length === 0}
            >
              {t('pr.create')}
            </Button>
          </div>
        </Form>
    </FormWorkspace>
  );
}