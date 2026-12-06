import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Form, Input, Select, Table } from 'antd';
import type { TableColumnsType } from 'antd';
import {
  useBuyerSuppliersApi,
  type BuyerSupplierLink,
} from '../../api/buyer-suppliers';
import { useItemCategoriesApi } from '../../api/item-categories';
import type { ItemCategory } from '../../types/item';
import { useAuth } from '../../context/AuthContext';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';

export function BuyerSuppliersPage() {
  const { listBuyerSuppliers, inviteBuyerSupplier, updateBuyerSupplierStatus } = useBuyerSuppliersApi();
  const { listItemCategories } = useItemCategoriesApi();

  const { session } = useAuth();
  const [rows, setRows] = useState<BuyerSupplierLink[]>([]);
  const [categories, setCategories] = useState<ItemCategory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm<{
    supplierTaxId: string;
    categories: string[];
  }>();

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      setRows(await listBuyerSuppliers());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!session?.token) return;
    void listItemCategories().then(setCategories).catch((err) => {
      setError(err instanceof Error ? err.message : 'Failed to load categories');
    });
  }, [session?.token, listItemCategories]);

  const toggleStatus = useCallback(async (
    row: BuyerSupplierLink,
    action: 'activate' | 'suspend',
  ): Promise<void> => {
    if (!session?.token) return;
    setBusy(true);
    setError(null);
    try {
      await updateBuyerSupplierStatus(row.id, action);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  }, [session?.token, load]);

  const columns: TableColumnsType<BuyerSupplierLink> = useMemo(
    () => [
      {
        title: 'Supplier tenant',
        dataIndex: 'supplierTenantId',
        key: 'tenant',
        render: (id: string) => `${id.slice(0, 8)}…`,
      },
      {
        title: 'Status',
        dataIndex: 'status',
        key: 'status',
        render: (s: string) => <StatusTag status={s} />,
      },
      {
        title: 'Categories',
        dataIndex: 'categories',
        key: 'categories',
        render: (cats: string[]) => cats.join(', ') || '—',
      },
      {
        title: '',
        key: 'actions',
        render: (_, row) =>
          row.status === 'suspended' ? (
            <Button
              size="small"
              disabled={busy}
              onClick={() => void toggleStatus(row, 'activate')}
            >
              Activate
            </Button>
          ) : (
            <Button
              size="small"
              danger
              disabled={busy}
              onClick={() => void toggleStatus(row, 'suspend')}
            >
              Suspend
            </Button>
          ),
      },
    ],
    [busy, toggleStatus],
  );

  return (
    <div className="ws-list">
      <PageHeader
        kicker="Procurement / Suppliers"
        title="Buyer–supplier links"
        description="Registered relationships and onboarding status"
      />
      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}

      <Card variant="borderless">
        <Table
          rowKey="id"
          size="middle"
          loading={loading}
          columns={columns}
          dataSource={rows}
          pagination={false}
          scroll={{ x: 'max-content' }}
        />
      </Card>

      <Card title="Invite supplier" variant="borderless" style={{ marginTop: 16 }}>
        <Form
          form={form}
          layout="vertical"
          onFinish={async (values) => {
            if (!session?.token) return;
            setBusy(true);
            setError(null);
            try {
              await inviteBuyerSupplier({
                supplierTaxId: values.supplierTaxId?.trim() || undefined,
                categories: values.categories ?? [],
              });
              form.resetFields();
              await load();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Invite failed');
            } finally {
              setBusy(false);
            }
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 16,
            }}
          >
            <Form.Item name="supplierTaxId" label="Tax ID" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="categories" label="Categories">
              <Select
                mode="multiple"
                optionFilterProp="label"
                options={categories.filter((category) => category.status === 'active').map((category) => ({
                  value: category.id,
                  label: `${category.code} · ${category.name}`,
                }))}
              />
            </Form.Item>
          </div>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="primary" htmlType="submit" loading={busy}>
              Send invite
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
}
