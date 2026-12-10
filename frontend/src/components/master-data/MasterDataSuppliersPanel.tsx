import { useBuyerSuppliersApi, type BuyerSupplierLink } from '../../api/buyer-suppliers';
import { useBuyerSupplierDirectoryApi, type BuyerSupplierDirectoryEntry } from '../../api/buyer-supplier-directory';
import { useItemCategoriesApi } from '../../api/item-categories';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { App as AntApp, Button, Card, Drawer, Form, Input, Select, Space, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import type { ItemCategory } from '../../types/item';
import { formatDate } from '../../utils/format';
import { FilterBar } from '../layout/FilterBar';
import { StatusTag } from '../layout/StatusTag';
import { confirmDialog } from '../ui/ConfirmDialog';
import { EnterpriseTable } from '../ui/EnterpriseTable';
import { ErrorState } from '../ui/ErrorState';
import { PageHeader } from '../ui/PageHeader';
import { useToken, SectionTitle } from './shared';

export function MasterDataSuppliersPanel() {
  const { listBuyerSuppliers, inviteBuyerSupplier, updateBuyerSupplierCategories, updateBuyerSupplierStatus } = useBuyerSuppliersApi();
  const { listBuyerSupplierDirectory, createBuyerSupplierDirectoryEntry } = useBuyerSupplierDirectoryApi();
  const { listItemCategories } = useItemCategoriesApi();

  const token = useToken();
  const { t, locale } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<BuyerSupplierLink[]>([]);
  const [directoryEntries, setDirectoryEntries] = useState<BuyerSupplierDirectoryEntry[]>([]);
  const [categories, setCategories] = useState<ItemCategory[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [drawer, setDrawer] = useState<'create' | 'invite' | 'edit' | null>(null);
  const [editing, setEditing] = useState<BuyerSupplierLink | null>(null);
  const [form] = Form.useForm<{
    supplierTenantId?: string;
    supplierTaxId?: string;
    categories?: string[];
    legalName?: string;
    legalAddress?: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
    bankName?: string;
    bankAccountNumber?: string;
    bankAccountName?: string;
  }>();

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [links, directory] = await Promise.all([
        listBuyerSuppliers(),
        listBuyerSupplierDirectory(),
      ]);
      setRows(links);
      setDirectoryEntries(directory);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [token, listBuyerSuppliers, listBuyerSupplierDirectory]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!token) return;
    void listItemCategories()
      .then(setCategories)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load categories'));
  }, [token, listItemCategories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      const haystack = [
        row.legalName,
        row.taxId,
        row.supplierTenantId,
        row.categories.join(' '),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [rows, search]);

  function openCreate(): void {
    setEditing(null);
    form.resetFields();
    setDrawer('create');
  }

  function openInvite(): void {
    setEditing(null);
    form.resetFields();
    setDrawer('invite');
  }

  function openEdit(row: BuyerSupplierLink): void {
    setEditing(row);
    const selectedCategories = categories
      .filter((category) =>
        row.categories.includes(category.id) ||
        row.categories.includes(category.code) ||
        row.categories.includes(category.name),
      )
      .map((category) => category.id);
    form.setFieldsValue({
      supplierTenantId: row.supplierTenantId,
      supplierTaxId: row.taxId,
      categories: selectedCategories,
    });
    setDrawer('edit');
  }

  function closeDrawer(): void {
    // Only flip `open` here: clearing editing/form mid-animation re-renders
    // the drawer body while it slides and causes visible stutter. Cleanup
    // runs in the Drawer's afterOpenChange once fully closed.
    setDrawer(null);
  }

  async function onSave(): Promise<void> {
    if (!token) return;
    const values = await form.validateFields();
    const selectedCategories = values.categories ?? [];
    const bankValues = [values.bankName, values.bankAccountNumber, values.bankAccountName];
    if (drawer === 'create' && bankValues.some(Boolean) && bankValues.some((value) => !value?.trim())) {
      setError(t('suppliers.completeBankDetails'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (drawer === 'create') {
        await createBuyerSupplierDirectoryEntry({
          legalName: values.legalName?.trim() ?? '',
          taxId: values.supplierTaxId?.trim() ?? '',
          legalAddress: values.legalAddress?.trim() ?? '',
          contactName: values.contactName?.trim() ?? '',
          contactEmail: values.contactEmail?.trim() ?? '',
          contactPhone: values.contactPhone?.trim() ?? '',
          bankName: values.bankName?.trim() || undefined,
          bankAccountNumber: values.bankAccountNumber?.trim() || undefined,
          bankAccountName: values.bankAccountName?.trim() || undefined,
          categories: selectedCategories,
        });
      } else if (drawer === 'invite') {
        await inviteBuyerSupplier({
          supplierTaxId: values.supplierTaxId?.trim(),
          categories: selectedCategories,
        });
      } else if (editing) {
        await updateBuyerSupplierCategories(editing.id, selectedCategories);
      }
      closeDrawer();
      message.success(t('common.saved'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(
    action: 'activate' | 'suspend',
  ): Promise<void> {
    if (!token || !editing) return;
    setBusy(true);
    setError(null);
    try {
      await updateBuyerSupplierStatus(editing.id, action);
      closeDrawer();
      message.success(t('common.updatedSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  }

  const columns: TableColumnsType<BuyerSupplierLink> = [
    {
      title: t('suppliers.col.name'),
      key: 'name',
      render: (_, row) => (
        <div>
          <strong>{row.legalName || row.supplierTenantName || `#${row.supplierTenantId.slice(0, 8)}`}</strong>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {[row.supplierTenantName, row.supplierTenantSlug].filter(Boolean).join(' · ') || row.taxId || ''}
            </Typography.Text>
          </div>
        </div>
      ),
    },
    {
      title: t('suppliers.col.tax'),
      dataIndex: 'taxId',
      key: 'tax',
      render: (tax: string | undefined) => tax || '—',
    },
    {
      title: t('suppliers.col.categories'),
      dataIndex: 'categories',
      key: 'categories',
      render: (ids: string[]) => ids
        .map((id) => categories.find((category) => category.id === id)?.name ?? id)
        .join(', ') || '—',
    },
    {
      title: t('pr.col.status'),
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => <StatusTag status={status} />,
    },
    {
      title: t('suppliers.col.updated'),
      dataIndex: 'updatedAt',
      key: 'updated',
      render: (iso: string) => formatDate(iso, locale),
    },
    {
      title: '',
      key: 'actions',
      width: 96,
      render: (_, row) => (
        <Button type="link" size="small" onClick={() => openEdit(row)}>
          {t('suppliers.edit')}
        </Button>
      ),
    },
  ];

  const directoryColumns: TableColumnsType<BuyerSupplierDirectoryEntry> = [
    { title: t('suppliers.col.name'), dataIndex: 'legalName', key: 'legalName' },
    { title: t('suppliers.col.tax'), dataIndex: 'taxId', key: 'taxId' },
    { title: t('suppliers.legalAddress'), dataIndex: 'legalAddress', key: 'legalAddress' },
    {
      title: t('suppliers.contactName'),
      key: 'contact',
      render: (_, row) => `${row.contactName} · ${row.contactEmail} · ${row.contactPhone}`,
    },
    {
      title: t('suppliers.bankDetails'),
      key: 'bank',
      render: (_, row) => row.bankName
        ? `${row.bankName} · ${row.bankAccountNumber} · ${row.bankAccountName}`
        : '—',
    },
    {
      title: t('suppliers.field.categories'),
      dataIndex: 'categories',
      key: 'categories',
      render: (ids: string[]) => ids
        .map((id) => categories.find((category) => category.id === id)?.name ?? id)
        .join(', ') || '—',
    },
    { title: t('pr.col.status'), dataIndex: 'status', key: 'status' },
  ];
  const categoryOptions = categories
    .filter((category) =>
      category.status === 'active' || editing?.categories.includes(category.id),
    )
    .map((category) => ({
      value: category.id,
      label: `${category.code} · ${category.name}`,
      disabled: category.status !== 'active',
    }));

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.suppliers')}
        title={t('nav.suppliers')}
        description={t('suppliers.desc')}
        actions={(
          <Space>
            <Button type="primary" onClick={openCreate}>{t('suppliers.create')}</Button>
            <Button onClick={openInvite}>{t('suppliers.linkExisting')}</Button>
          </Space>
        )}
      />

      {error && !drawer ? (
        <ErrorState message={error} onRetry={() => void load()} style={{ marginBottom: 16 }} />
      ) : null}

      <Card variant="borderless">
        <FilterBar>
          <Input.Search
            allowClear
            placeholder={t('suppliers.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 240, maxWidth: 360 }}
          />
          <Button onClick={() => void load()}>{t('common.refresh')}</Button>
        </FilterBar>
        <EnterpriseTable<BuyerSupplierLink>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={filtered}
          emptyText={t('suppliers.empty')}
        />
      </Card>

      <Card title={t('suppliers.directoryTitle')} variant="borderless" style={{ marginTop: 16 }}>
        <EnterpriseTable<BuyerSupplierDirectoryEntry>
          rowKey="id"
          loading={loading}
          columns={directoryColumns}
          dataSource={directoryEntries}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Drawer
        title={drawer === 'edit' ? t('suppliers.edit') : drawer === 'invite' ? t('suppliers.linkExisting') : t('suppliers.create')}
        open={drawer !== null}
        onClose={closeDrawer}
        afterOpenChange={(open) => {
          if (!open) {
            setEditing(null);
            form.resetFields();
          }
        }}
        width={560}
        placement="right"
        extra={
          <Space>
            <Button onClick={closeDrawer}>{t('common.cancel')}</Button>
            <Button type="primary" loading={busy} onClick={() => void onSave()}>
              {drawer === 'edit' || drawer === 'create' ? t('suppliers.save') : t('suppliers.invite')}
            </Button>
          </Space>
        }
      >
        {error && drawer ? (
          <ErrorState message={error} style={{ marginBottom: 16 }} />
        ) : null}
        {drawer === 'edit' && editing ? (
          <Space style={{ marginBottom: 16, justifyContent: "space-between", display: "flex", flex: 1 }}>
            <Space direction="vertical" size={4} >
              <Typography.Text strong >
                {editing.legalName}
              </Typography.Text>
            </Space>
            <StatusTag status={editing.status} />
          </Space>
        ) : null}
        <Form form={form} layout="vertical" requiredMark>
          {drawer === 'create' ? (
            <>
              <Form.Item name="legalName" label={t('suppliers.legalName')} rules={[{ required: true }]}>
                <Input maxLength={255} />
              </Form.Item>
              <Form.Item name="supplierTaxId" label={t('suppliers.field.tax')} rules={[{ required: true ,  message:"Vui lòng nhập"  }]}>
                <Input maxLength={64} />
              </Form.Item>
              <Form.Item name="legalAddress" label={t('suppliers.legalAddress')} rules={[{ required: true , message:"Vui lòng nhập " + t('suppliers.legalAddress') }]}>
                <Input.TextArea maxLength={512} rows={2} />
              </Form.Item>
              <Form.Item name="contactName" label={t('suppliers.contactName')} rules={[{ required: true }]}>
                <Input maxLength={255} />
              </Form.Item>
              <Form.Item name="contactEmail" label={t('suppliers.contactEmail')} rules={[{ required: true, type: 'email' }]}>
                <Input maxLength={320} />
              </Form.Item>
              <Form.Item name="contactPhone" label={t('suppliers.contactPhone')} rules={[{ required: true }]}>
                <Input maxLength={32} />
              </Form.Item>
              <SectionTitle>{t('suppliers.bankDetails')}</SectionTitle>
              <Form.Item name="bankName" label={t('suppliers.bankName')}>
                <Input maxLength={128} />
              </Form.Item>
              <Form.Item name="bankAccountNumber" label={t('suppliers.bankAccountNumber')}>
                <Input maxLength={64} />
              </Form.Item>
              <Form.Item name="bankAccountName" label={t('suppliers.bankAccountName')}>
                <Input maxLength={255} />
              </Form.Item>
              <Form.Item name="categories" label={t('suppliers.field.categories')} rules={[{ required: false }]}>
                <Select mode="multiple" optionFilterProp="label" options={categoryOptions} />
              </Form.Item>
              {categoryOptions.length === 0 ? (
                <Typography.Text type="secondary">{t('suppliers.noCategories')}</Typography.Text>
              ) : null}
            </>
          ) : drawer === 'invite' ? (
            <>
              <Form.Item name="supplierTaxId" label={t('suppliers.field.tax')} rules={[{ required: true }]}>
                <Input maxLength={64} />
              </Form.Item>
              <Form.Item name="categories" label={t('suppliers.field.categories')}>
                <Select mode="multiple" optionFilterProp="label" options={categoryOptions} />
              </Form.Item>
            </>
          ) : (
            <>
              {/* <Form.Item
                name="supplierTenantId"
                label={t('suppliers.field.tenant')}
                extra={
                  editing
                    ? tenantLabel({
                        name: editing?.supplierTenantName,
                        slug: editing?.supplierTenantSlug,
                      })
                    : undefined
                }
              >
                <Input disabled />
              </Form.Item> */}
              <Form.Item name="supplierTaxId" label={t('suppliers.field.tax')}>
                <Input disabled />
              </Form.Item>
            </>
          )}
          {drawer === 'edit' ? (
            <Form.Item name="categories" label={t('suppliers.field.categories')}>
              <Select mode="multiple" optionFilterProp="label" options={categoryOptions} />
            </Form.Item>
          ) : null}
        </Form>
        {drawer === 'edit' && editing?.status === 'active' ? (
          <Button
            danger
            disabled={busy}
            onClick={() =>
              confirmDialog({
                title: t('suppliers.confirmSuspendTitle'),
                content: t('suppliers.confirmSuspendDesc'),
                okText: t('suppliers.suspend'),
                cancelText: t('common.cancel'),
                danger: true,
                onOk: () => changeStatus('suspend'),
              })
            }
          >
            {t('suppliers.suspend')}
          </Button>
        ) : null}
        {drawer === 'edit' && editing?.status === 'suspended' ? (
          <Button disabled={busy} onClick={() => void changeStatus('activate')}>
            {t('suppliers.activate')}
          </Button>
        ) : null}
      </Drawer>
    </div>
  );
}
