import { useCallback, useEffect, useState } from 'react';
import { App as AntApp, Button, Descriptions, Form, Input, InputNumber, Modal, Select, Space } from 'antd';
import { useCurrenciesApi, type Currency, type CurrencyExchangeRate } from '../../api/currencies';
import { useI18n } from '../../i18n/LocaleProvider';
import { Badge } from '../ui/Badge';
import { useToken, MasterPanel, DataTable, SectionTitle } from './shared';

export function MasterDataCurrenciesPanel() {
  const api = useCurrenciesApi(), token = useToken(), { t } = useI18n(), { message } = AntApp.useApp();
  const [currencies, setCurrencies] = useState<Currency[]>([]), [rates, setRates] = useState<CurrencyExchangeRate[]>([]);
  const [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [error, setError] = useState<string | null>(null);
  const [baseCode, setBaseCode] = useState('EUR');
  const [searchText, setSearchText] = useState('');
  const [currencyModal, setCurrencyModal] = useState<Currency | 'new' | null>(null), [rateModal, setRateModal] = useState<CurrencyExchangeRate | 'new' | null>(null);
  const [viewRate, setViewRate] = useState<CurrencyExchangeRate | null>(null);
  const [currencyForm] = Form.useForm(), [rateForm] = Form.useForm();
  const load = useCallback(async () => {
    if (!token) return;
    try { const [c, r] = await Promise.all([api.list(), api.listRates()]); setCurrencies(c); setRates(r); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }, [token, api]);
  // The loader updates state only after its API requests settle.
  // oxlint-disable-next-line react(set-state-in-effect)
  useEffect(() => { void load(); }, [load]);
  const currencyLabel = (id: string) => { const c = currencies.find((x) => x.id === id); return c ? `${c.code} · ${c.name}` : id; };
  const query = searchText.trim().toLocaleLowerCase();
  const filteredCurrencies = currencies.filter((c) => `${c.code} ${c.name} ${c.symbol ?? ''}`.toLocaleLowerCase().includes(query));
  const filteredRates = rates.filter((r) => `${currencyLabel(r.fromCurrencyId)} ${currencyLabel(r.toCurrencyId)} ${r.rate} ${r.rateDate} ${r.source}`.toLocaleLowerCase().includes(query));
  function openCurrency(row: Currency | 'new') {
    currencyForm.resetFields(); setCurrencyModal(row); currencyForm.setFieldsValue(row === 'new' ? { decimalPlaces: 2 } : row);
  }
  function openRate(row: CurrencyExchangeRate | 'new') {
    rateForm.resetFields(); setRateModal(row); rateForm.setFieldsValue(row === 'new' ? { rate: 1 } : { ...row, rate: Number(row.rate) });
  }
  async function saveCurrency() {
    const values = await currencyForm.validateFields(); setBusy(true);
    try { if (currencyModal === 'new') await api.create(values); else if (currencyModal) await api.update(currencyModal.id, values); setCurrencyModal(null); message.success(t(currencyModal === 'new' ? 'common.createdSuccess' : 'common.updatedSuccess')); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  async function saveRate() {
    const values = await rateForm.validateFields(); setBusy(true);
    try { if (rateModal === 'new') await api.createRate(values); else if (rateModal) await api.updateRate(rateModal.id, values); setRateModal(null); message.success(t(rateModal === 'new' ? 'common.createdSuccess' : 'common.updatedSuccess')); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  async function syncFromProvider() {
    setBusy(true);
    try {
      const result = await api.sync(baseCode);
      message.success(`Đã lưu ${result.currencyCount} tiền tệ và ${result.rateCount} tỷ giá (${result.rateDate ?? 'ngày gần nhất'}) từ ${result.provider}.`);
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  return <MasterPanel title={t('nav.currencies')} error={error}>
    <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
      <Input.Search aria-label="Tìm tiền tệ hoặc tỷ giá" placeholder="Tìm mã, tên hoặc cặp tỷ giá" allowClear value={searchText} onChange={(e) => setSearchText(e.target.value)} style={{ width: 280 }} />
      <Input aria-label="Mã tiền cơ sở" value={baseCode} onChange={(e) => setBaseCode(e.target.value.toUpperCase())} maxLength={3} style={{ width: 100 }} />
      <Button loading={busy} onClick={() => void syncFromProvider()}>Đồng bộ danh mục & tỷ giá</Button>
      <Button type="primary" onClick={() => openCurrency('new')}>Thêm tiền tệ</Button>
    </Space>
    <DataTable headers={['Mã', 'Tên tiền tệ', 'Ký hiệu', 'Số lẻ', 'Trạng thái', '']} loading={loading} rows={filteredCurrencies.map((c) => [c.code, c.name, c.symbol || '—', String(c.decimalPlaces), <Badge key={c.id} status={c.status} />, <Button key={`edit-${c.id}`} onClick={() => openCurrency(c)}>Chỉnh sửa</Button>])} />
    <SectionTitle>Giá trị quy đổi song song</SectionTitle>
    <Space style={{ width: '100%', justifyContent: 'flex-end', marginBottom: 12 }}><Button type="primary" disabled={currencies.filter((c) => c.status === 'active').length < 2} onClick={() => openRate('new')}>Thêm tỷ giá</Button></Space>
    <DataTable headers={['Tiền nguồn', 'Tiền đích', 'Tỷ giá', 'Ngày tỷ giá', 'Nguồn', '']} loading={loading} rows={filteredRates.map((r) => [currencyLabel(r.fromCurrencyId), currencyLabel(r.toCurrencyId), r.rate, r.rateDate, r.source === 'frankfurter' ? 'Frankfurter' : 'Thủ công', <Space key={`actions-${r.id}`}><Button type="link" onClick={() => setViewRate(r)}>Xem</Button><Button onClick={() => openRate(r)}>Chỉnh sửa</Button></Space>])} />
    <Modal title="Chi tiết tỷ giá" open={viewRate !== null} centered footer={null} onCancel={() => setViewRate(null)} destroyOnHidden>
      {viewRate && <Descriptions bordered column={1} size="small">
        <Descriptions.Item label="Tiền nguồn">{currencyLabel(viewRate.fromCurrencyId)}</Descriptions.Item>
        <Descriptions.Item label="Tiền đích">{currencyLabel(viewRate.toCurrencyId)}</Descriptions.Item>
        <Descriptions.Item label="Tỷ giá">{viewRate.rate}</Descriptions.Item>
        <Descriptions.Item label="Ngày tỷ giá">{viewRate.rateDate}</Descriptions.Item>
        <Descriptions.Item label="Nguồn dữ liệu">{viewRate.source === 'frankfurter' ? 'Frankfurter' : 'Thủ công'}</Descriptions.Item>
      </Descriptions>}
    </Modal>
    <Modal title={currencyModal === 'new' ? 'Thêm tiền tệ' : 'Chỉnh sửa tiền tệ'} open={currencyModal !== null} centered onCancel={() => setCurrencyModal(null)} onOk={() => void saveCurrency()} confirmLoading={busy} destroyOnHidden>
      <Form form={currencyForm} layout="vertical">
        <Form.Item name="code" label="Mã ISO 4217" rules={[{ required: true, len: 3 }]}><Input maxLength={3} disabled={currencyModal !== 'new'} /></Form.Item>
        <Form.Item name="name" label="Tên tiền tệ" rules={[{ required: true }]}><Input maxLength={100} /></Form.Item>
        <Form.Item name="symbol" label="Ký hiệu"><Input maxLength={8} /></Form.Item>
        <Form.Item name="decimalPlaces" label="Số chữ số thập phân" rules={[{ required: true }]}><InputNumber min={0} max={6} precision={0} style={{ width: '100%' }} /></Form.Item>
        {currencyModal !== 'new' && <Form.Item name="status" label="Trạng thái"><Select options={[{ value: 'active', label: 'Đang sử dụng' }, { value: 'inactive', label: 'Ngừng sử dụng' }]} /></Form.Item>}
      </Form>
    </Modal>
    <Modal title={rateModal === 'new' ? 'Thêm tỷ giá' : 'Chỉnh sửa tỷ giá'} open={rateModal !== null} centered onCancel={() => setRateModal(null)} onOk={() => void saveRate()} confirmLoading={busy} destroyOnHidden>
      <Form form={rateForm} layout="vertical">
        <Form.Item name="fromCurrencyId" label="Tiền nguồn" rules={[{ required: true }]}><Select options={currencies.filter((c) => c.status === 'active').map((c) => ({ value: c.id, label: currencyLabel(c.id) }))} /></Form.Item>
        <Form.Item name="toCurrencyId" label="Tiền đích" rules={[{ required: true }, ({ getFieldValue }) => ({ validator(_, value) { return value && value === getFieldValue('fromCurrencyId') ? Promise.reject(new Error('Tiền nguồn và tiền đích phải khác nhau')) : Promise.resolve(); } })]}><Select options={currencies.filter((c) => c.status === 'active').map((c) => ({ value: c.id, label: currencyLabel(c.id) }))} /></Form.Item>
        <Form.Item name="rate" label="Tỷ giá (1 đơn vị tiền nguồn = bao nhiêu tiền đích)" rules={[{ required: true }]}><InputNumber min={0.0000000001} precision={10} style={{ width: '100%' }} /></Form.Item>
      </Form>
    </Modal>
  </MasterPanel>;
}
