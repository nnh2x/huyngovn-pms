import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  App as AntApp,
  Button,
  Drawer,
  Flex,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
} from 'antd';
import {
  CopyOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import { useProcurementTermsApi } from '../../api/procurement-terms';
import { useI18n } from '../../i18n/LocaleProvider';
import type { MessageKey } from '../../i18n/messages';
import type { DeliveryTerm, ShippingMethod } from '../../types/procurement-terms';
import { leadTimeSummary } from '../../types/procurement-terms';
import { formatDate } from '../../utils/format';
import { confirmDialog } from '../ui/ConfirmDialog';
import { CollapsibleSearchPanel, FilterField, SearchFilterForm } from '../ui/CollapsibleSearchPanel';
import { Badge } from '../ui/Badge';
import {
  DataTable,
  IconActionButton,
  MasterPanel,
  MasterToolbar,
  RowActions,
  SectionTitle,
  useToken,
} from './shared';

const LEAD_UNIT_LABELS: Record<string, MessageKey> = {
  day: 'terms.leadUnit.day',
  week: 'terms.leadUnit.week',
  month: 'terms.leadUnit.month',
};
const LEAD_BASIS_LABELS: Record<string, MessageKey> = {
  calendar_days: 'terms.leadBasis.calendar_days',
  working_days: 'terms.leadBasis.working_days',
};
const LEAD_TRIGGER_LABELS: Record<string, MessageKey> = {
  po_issued: 'terms.trigger.po_issued',
  po_confirmed: 'terms.trigger.po_confirmed',
  contract_signed: 'terms.trigger.contract_signed',
  advance_payment_received: 'terms.trigger.advance_payment_received',
  specification_approved: 'terms.trigger.specification_approved',
  custom: 'terms.trigger.custom',
};
const FREIGHT_LABELS: Record<string, MessageKey> = {
  buyer: 'terms.freight.buyer',
  supplier: 'terms.freight.supplier',
  shared: 'terms.freight.shared',
};
const SHIP_COST_LABELS: Record<string, MessageKey> = {
  included_in_item_price: 'terms.shipCost.included_in_item_price',
  separate_charge: 'terms.shipCost.separate_charge',
  free_shipping: 'terms.shipCost.free_shipping',
  buyer_arranged: 'terms.shipCost.buyer_arranged',
  to_be_confirmed: 'terms.shipCost.to_be_confirmed',
};

export function MasterDataDeliveryTermsPanel() {
  const api = useProcurementTermsApi();
  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();

  const [rows, setRows] = useState<DeliveryTerm[]>([]);
  const [methods, setMethods] = useState<ShippingMethod[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [draftSearch, setDraftSearch] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<DeliveryTerm | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [leadTimeDays, setLeadTimeDays] = useState<number | undefined>(undefined);
  const [leadTimeUnit, setLeadTimeUnit] = useState<string | undefined>(undefined);
  const [leadTimeBasis, setLeadTimeBasis] = useState<string | undefined>(undefined);
  const [leadTimeTrigger, setLeadTimeTrigger] = useState<string | undefined>(undefined);
  const [shippingMethodId, setShippingMethodId] = useState<string | undefined>(undefined);
  const [freight, setFreight] = useState<string>('supplier');
  const [shipCost, setShipCost] = useState<string>('separate_charge');
  const [allowPartial, setAllowPartial] = useState(false);
  const [allowEarly, setAllowEarly] = useState(false);
  const [insurance, setInsurance] = useState(false);
  const [packaging, setPackaging] = useState('');
  const [inspection, setInspection] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [additionalTerms, setAdditionalTerms] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [termStatus, setTermStatus] = useState<string>('active');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [res, meth] = await Promise.all([
        api.listDeliveryTerms({
          page, limit: pageSize,
          search: search.trim() || undefined,
          status: status || undefined,
        }),
        api.listShippingMethods({ activeOnly: true }),
      ]);
      setRows(res.data);
      setTotal(res.meta.total);
      setMethods(meth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, page, pageSize, search, status]);

  useEffect(() => {
    void load();
  }, [load]);

  function applySearch() {
    setSearch(draftSearch);
    setStatus(draftStatus);
    setPage(1);
  }

  function resetSearch() {
    setDraftSearch('');
    setDraftStatus('');
    setSearch('');
    setStatus('');
    setPage(1);
  }

  const methodById = useMemo(() => {
    const map = new Map<string, ShippingMethod>();
    for (const m of methods) map.set(m.id, m);
    return map;
  }, [methods]);

  function resetForm() {
    setEditing(null);
    setCode('');
    setName('');
    setDescription('');
    setLeadTimeDays(undefined);
    setLeadTimeUnit(undefined);
    setLeadTimeBasis(undefined);
    setLeadTimeTrigger(undefined);
    setShippingMethodId(methods[0]?.id);
    setFreight('supplier');
    setShipCost('separate_charge');
    setAllowPartial(false);
    setAllowEarly(false);
    setInsurance(false);
    setPackaging('');
    setInspection(false);
    setInstructions('');
    setAdditionalTerms('');
    setIsDefault(false);
    setTermStatus('active');
  }

  function openCreate() {
    resetForm();
    setDrawerOpen(true);
  }

  function openEdit(term: DeliveryTerm) {
    setEditing(term);
    setCode(term.code);
    setName(term.name);
    setDescription(term.description ?? '');
    setLeadTimeDays(term.leadTimeDays ?? undefined);
    setLeadTimeUnit(term.leadTimeUnit ?? undefined);
    setLeadTimeBasis(term.leadTimeBasis ?? undefined);
    setLeadTimeTrigger(term.leadTimeTrigger ?? undefined);
    setShippingMethodId(term.shippingMethodId ?? undefined);
    setFreight(term.freightResponsibility);
    setShipCost(term.shippingCostType);
    setAllowPartial(term.allowPartialDelivery);
    setAllowEarly(term.allowEarlyDelivery);
    setInsurance(term.shippingInsuranceRequired);
    setPackaging(term.packagingRequirements ?? '');
    setInspection(term.inspectionRequired);
    setInstructions(term.deliveryInstructions ?? '');
    setAdditionalTerms(term.additionalTerms ?? '');
    setIsDefault(term.isDefault);
    setTermStatus(term.status);
    setDrawerOpen(true);
  }

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      const body = {
        name: name.trim(),
        description: description.trim() || undefined,
        leadTimeDays,
        leadTimeUnit,
        leadTimeBasis,
        leadTimeTrigger,
        shippingMethodId,
        freightResponsibility: freight,
        shippingCostType: shipCost,
        allowPartialDelivery: allowPartial,
        allowEarlyDelivery: allowEarly,
        shippingInsuranceRequired: insurance,
        packagingRequirements: packaging.trim() || undefined,
        inspectionRequired: inspection,
        deliveryInstructions: instructions.trim() || undefined,
        additionalTerms: additionalTerms.trim() || undefined,
        isDefault,
        status: termStatus as 'active' | 'inactive',
      };
      if (editing) {
        await api.updateDeliveryTerm({ id: editing.id, body });
        message.success(t('common.updatedSuccess'));
      } else {
        await api.createDeliveryTerm({ code: code.trim(), ...body });
        message.success(t('common.createdSuccess'));
      }
      setDrawerOpen(false);
      if (!editing && page !== 1) setPage(1);
      else await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(term: DeliveryTerm) {
    setBusy(true);
    try {
      await api.updateDeliveryTerm({
        id: term.id,
        body: { status: term.status === 'active' ? 'inactive' : 'active' },
      });
      message.success(t('common.updatedSuccess'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  }

  async function duplicate(term: DeliveryTerm) {
    setBusy(true);
    try {
      await api.duplicateDeliveryTerm({ id: term.id });
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Duplicate failed');
    } finally {
      setBusy(false);
    }
  }

  function remove(term: DeliveryTerm) {
    confirmDialog({
      title: t('master.deleteConfirmTitle'),
      content: `${term.code} · ${term.name} — ${t('master.deleteConfirmDesc')}`,
      okText: t('suppliers.delete'),
      cancelText: t('common.cancel'),
      danger: true,
      onOk: async () => {
        await api.deleteDeliveryTerm(term.id);
        message.success(t('master.deletedSuccess'));
        await load();
      },
    });
  }

  const enumOptions = (map: Record<string, MessageKey>) =>
    Object.entries(map).map(([value, key]) => ({ value, label: t(key) }));

  return (
    <>
      <CollapsibleSearchPanel onSearch={applySearch} onReset={resetSearch} loading={loading}>
        <SearchFilterForm>
          <FilterField label={t('pr.search')}>
            <Input
              allowClear
              placeholder={`${t('master.field.code')} / ${t('master.field.name')}`}
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
            />
          </FilterField>
          <FilterField label={t('common.status')}>
            <Select
              allowClear
              value={draftStatus || undefined}
              placeholder={t('pr.filter.all')}
              onChange={(v) => setDraftStatus(v ?? '')}
              options={[
                { value: 'active', label: t('status.active') },
                { value: 'inactive', label: t('status.inactive') },
              ]}
            />
          </FilterField>
        </SearchFilterForm>
      </CollapsibleSearchPanel>

      <MasterPanel title={t('nav.deliveryTerms')} error={error}>
        <MasterToolbar
          count={total}
          onCreate={openCreate}
          createLabel={t('terms.addDeliveryTerm')}
          onRefresh={() => void load()}
          refreshLoading={loading}
        />
        <DataTable
          pagination={{ current: page, pageSize, total }}
          onPageChange={(p, s) => {
            setPage(p);
            setPageSize(s);
          }}
          headers={[
            t('master.field.code'),
            t('master.field.name'),
            t('terms.field.leadTime'),
            t('terms.field.shippingMethod'),
            t('terms.field.freight'),
            t('terms.field.shippingCost'),
            t('terms.field.allowPartial'),
            t('terms.field.isDefault'),
            t('common.status'),
            '',
          ]}
          loading={loading}
          rows={rows.map((r) => [
            <strong key={`${r.id}-code`}>{r.code}</strong>,
            r.name,
            leadTimeSummary(r),
            r.shippingMethodId
              ? (methodById.get(r.shippingMethodId)?.name ?? `#${r.shippingMethodId.slice(0, 8)}`)
              : '—',
            t(FREIGHT_LABELS[r.freightResponsibility] ?? 'terms.freight.supplier'),
            t(SHIP_COST_LABELS[r.shippingCostType] ?? 'terms.shipCost.separate_charge'),
            r.allowPartialDelivery ? '✓' : '—',
            r.isDefault ? <Tag color="gold" key={`${r.id}-def`}>★</Tag> : '—',
            <Badge key={`${r.id}-status`} status={r.status} />,
            <RowActions
              key={`${r.id}-actions`}
              onEdit={() => openEdit(r)}
              onDelete={() => remove(r)}
            >
              <IconActionButton
                icon={<CopyOutlined />}
                label={t('terms.duplicate')}
                onClick={() => void duplicate(r)}
              />
              <IconActionButton
                icon={r.status === 'active' ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                label={r.status === 'active' ? t('employees.deactivate') : t('employees.activate')}
                danger={r.status === 'active'}
                disabled={busy}
                onClick={() => void toggleStatus(r)}
              />
            </RowActions>,
          ])}
        />

        <Drawer
          title={editing ? t('common.edit') : t('terms.addDeliveryTerm')}
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          width={760}
          destroyOnHidden
        >
          <form onSubmit={(e) => void submit(e)}>
            <Form layout="vertical" component={false}>
              <Form.Item label={t('master.field.code')} required>
                <Input value={code} onChange={(e) => setCode(e.target.value)} disabled={!!editing} required />
              </Form.Item>
              <Form.Item label={t('master.field.name')} required>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </Form.Item>
              <Form.Item label={t('terms.field.description')}>
                <Input.TextArea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
              </Form.Item>

              <SectionTitle>{t('terms.field.leadTime')}</SectionTitle>
              <Space size="large" wrap>
                <Form.Item label={t('terms.field.leadTime')}>
                  <InputNumber min={0} value={leadTimeDays} onChange={(v) => setLeadTimeDays(v ?? undefined)} style={{ width: 140 }} />
                </Form.Item>
                <Form.Item label={t('terms.field.leadTimeUnit')}>
                  <Select allowClear value={leadTimeUnit} onChange={(v) => setLeadTimeUnit(v)} options={enumOptions(LEAD_UNIT_LABELS)} style={{ width: 160 }} />
                </Form.Item>
                <Form.Item label={t('terms.field.leadTimeBasis')}>
                  <Select allowClear value={leadTimeBasis} onChange={(v) => setLeadTimeBasis(v)} options={enumOptions(LEAD_BASIS_LABELS)} style={{ width: 180 }} />
                </Form.Item>
                <Form.Item label={t('terms.field.leadTimeTrigger')}>
                  <Select allowClear value={leadTimeTrigger} onChange={(v) => setLeadTimeTrigger(v)} options={enumOptions(LEAD_TRIGGER_LABELS)} style={{ width: 220 }} />
                </Form.Item>
              </Space>

              <SectionTitle>{t('terms.field.shippingMethod')}</SectionTitle>
              <Space size="large" wrap>
                <Form.Item label={t('terms.field.shippingMethod')}>
                  <Select
                    showSearch
                    optionFilterProp="label"
                    allowClear
                    value={shippingMethodId}
                    onChange={(v) => setShippingMethodId(v)}
                    options={methods.map((m) => ({ value: m.id, label: `${m.code} — ${m.name}` }))}
                    style={{ width: 260 }}
                  />
                </Form.Item>
                <Form.Item label={t('terms.field.freight')} required>
                  <Select value={freight} onChange={setFreight} options={enumOptions(FREIGHT_LABELS)} style={{ width: 180 }} />
                </Form.Item>
                <Form.Item label={t('terms.field.shippingCost')} required>
                  <Select value={shipCost} onChange={setShipCost} options={enumOptions(SHIP_COST_LABELS)} style={{ width: 220 }} />
                </Form.Item>
                <Form.Item label={t('terms.field.insurance')}>
                  <Switch checked={insurance} onChange={setInsurance} />
                </Form.Item>
              </Space>

              <SectionTitle>{t('terms.field.deliveryInstructions')}</SectionTitle>
              <Space size="large" wrap>
                <Form.Item label={t('terms.field.allowPartial')}>
                  <Switch checked={allowPartial} onChange={setAllowPartial} />
                </Form.Item>
                <Form.Item label={t('terms.field.allowEarly')}>
                  <Switch checked={allowEarly} onChange={setAllowEarly} />
                </Form.Item>
                <Form.Item label={t('terms.field.inspection')}>
                  <Switch checked={inspection} onChange={setInspection} />
                </Form.Item>
              </Space>
              <Form.Item label={t('terms.field.packaging')}>
                <Input.TextArea rows={2} value={packaging} onChange={(e) => setPackaging(e.target.value)} />
              </Form.Item>
              <Form.Item label={t('terms.field.deliveryInstructions')}>
                <Input.TextArea rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
              </Form.Item>

              <SectionTitle>{t('terms.field.additionalTerms')}</SectionTitle>
              <Form.Item label={t('terms.field.additionalTerms')}>
                <Input.TextArea rows={2} value={additionalTerms} onChange={(e) => setAdditionalTerms(e.target.value)} />
              </Form.Item>
              <Space size="large" wrap>
                <Form.Item label={t('terms.field.isDefault')}>
                  <Switch checked={isDefault} onChange={setIsDefault} />
                </Form.Item>
                <Form.Item label={t('common.status')}>
                  <Select
                    value={termStatus}
                    onChange={setTermStatus}
                    style={{ width: 140 }}
                    options={[
                      { value: 'active', label: t('status.active') },
                      { value: 'inactive', label: t('status.inactive') },
                    ]}
                  />
                </Form.Item>
              </Space>
              <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
                {t('common.updated')}: {editing ? formatDate(editing.updatedAt) : '—'}
              </Typography.Text>
            </Form>
            <Flex justify="flex-end" gap="small">
              <Button onClick={() => setDrawerOpen(false)} disabled={busy}>
                {t('common.cancel')}
              </Button>
              <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>
                {t('common.save')}
              </Button>
            </Flex>
          </form>
        </Drawer>
      </MasterPanel>
    </>
  );
}
