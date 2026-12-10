import { useCompanyProfileApi } from '../../api/company-profile';
import { useEffect, useState, type FormEvent } from 'react';
import { App as AntApp, Button, Form, Input, Typography } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import { LoadingSkeleton } from '../ui/LoadingSkeleton';
import { useToken, MasterPanel } from './shared';

export function MasterDataCompanyPanel() {
  const { getCompanyProfile, createCompanyProfile, updateCompanyProfile } = useCompanyProfileApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof getCompanyProfile>> | null>(null);
  const [missing, setMissing] = useState(false);
  const [legalName, setLegalName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    void getCompanyProfile()
      .then((p) => {
        setProfile(p);
        setMissing(false);
        setLegalName(p.legalName);
        setTaxId(p.taxId);
        setAddress(p.legalAddressLine1);
        setCity(p.legalCity);
      })
      .catch(() => {
        setMissing(true);
        setProfile(null);
      });
  }, [token]);

  async function save(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token || !profile) return;
    setBusy(true);
    try {
      const updated = await updateCompanyProfile(profile.id, {
        legalName: legalName.trim(),
        taxId: taxId.trim(),
        legalAddressLine1: address.trim(),
        legalCity: city.trim(),
      });
      setProfile(updated);
      message.success(t('common.saved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function createProfile(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      const created = await createCompanyProfile({
        legalName: legalName.trim(),
        taxId: taxId.trim(),
        legalAddressLine1: address.trim(),
        legalCity: city.trim(),
        legalCountry: 'VN',
      });
      setProfile(created);
      setMissing(false);
      message.success(t('common.createdSuccess'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title={t('master.company')} error={error}>
      {missing && !profile ? (
        <form onSubmit={(e) => void createProfile(e)} className="form-span">
          <Form layout="vertical" component={false}>
            <Typography.Text type="secondary">No company profile yet — create one for this tenant.</Typography.Text>
            <Form.Item label="Legal name" required><Input value={legalName} onChange={(e) => setLegalName(e.target.value)} /></Form.Item>
            <Form.Item label="Tax ID" required><Input value={taxId} onChange={(e) => setTaxId(e.target.value)} /></Form.Item>
            <Form.Item label="Address" required><Input value={address} onChange={(e) => setAddress(e.target.value)} /></Form.Item>
            <Form.Item label="City" required><Input value={city} onChange={(e) => setCity(e.target.value)} /></Form.Item>
            <Button type="primary" htmlType="submit" loading={busy} disabled={busy}>Create company profile</Button>
          </Form>
        </form>
      ) : !profile ? (
        <LoadingSkeleton variant="form" showHeader={false} formFields={4} showActions={false} />
      ) : (
        <form onSubmit={(e) => void save(e)} className="form-span">
          <Form layout="vertical" component={false}>
            <Form.Item label="Legal name"><Input value={legalName} onChange={(e) => setLegalName(e.target.value)} /></Form.Item>
            <Form.Item label="Tax ID"><Input value={taxId} onChange={(e) => setTaxId(e.target.value)} /></Form.Item>
            <Form.Item label="Address"><Input value={address} onChange={(e) => setAddress(e.target.value)} /></Form.Item>
            <Form.Item label="City"><Input value={city} onChange={(e) => setCity(e.target.value)} /></Form.Item>
            <Button type="primary" htmlType="submit" loading={busy} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
          </Form>
        </form>
      )}
    </MasterPanel>
  );
}
