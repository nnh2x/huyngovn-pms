import { useProcurementConfigApi } from '../../api/procurement-config';
import { useEffect, useState, type FormEvent } from 'react';
import { App as AntApp, Button, Form, Input, InputNumber, Typography } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import { LoadingSkeleton } from '../ui/LoadingSkeleton';
import { useToken, MasterPanel } from './shared';

export function MasterDataProcurementConfigPanel() {
  const { getProcurementConfig, patchProcurementConfig } = useProcurementConfigApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [cfg, setCfg] = useState<Awaited<ReturnType<typeof getProcurementConfig>> | null>(null);
  const [currency, setCurrency] = useState('VND');
  const [paymentDays, setPaymentDays] = useState('30');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    void getProcurementConfig()
      .then((c) => {
        setCfg(c);
        setCurrency(c.defaultCurrency);
        setPaymentDays(String(c.defaultPaymentTermsDays));
      })
      .catch((e) => setError(String(e)));
  }, [token]);

  async function save(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      const next = await patchProcurementConfig({
        defaultCurrency: currency,
        defaultPaymentTermsDays: Number(paymentDays),
      });
      setCfg(next);
      message.success(t('common.saved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title={t('master.procurement')} error={error}>
      {cfg ? (
        <form onSubmit={(e) => void save(e)} className="form-span">
          <Form layout="vertical" component={false}>
            <Form.Item label="Default currency"><Input maxLength={3} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} /></Form.Item>
            <Form.Item label="Payment terms (days)"><InputNumber min={0} value={Number(paymentDays)} onChange={(v) => setPaymentDays(v != null ? String(v) : '0')} style={{ width: '100%' }} /></Form.Item>
            <Typography.Text type="secondary">Incoterm: {cfg.defaultIncoterm}</Typography.Text>
            <Button type="primary" htmlType="submit" loading={busy} disabled={busy} style={{ marginTop: 16 }}>Save defaults</Button>
          </Form>
        </form>
      ) : (
        <LoadingSkeleton variant="form" showHeader={false} formFields={2} showActions={false} />
      )}
    </MasterPanel>
  );
}
