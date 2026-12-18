import { useCompanyProfileApi } from "../../api/company-profile";
import { useEffect, useState, type FormEvent } from "react";
import { App as AntApp, Button, Col, Flex, Form, Input, Row } from "antd";
import { useI18n } from "../../i18n/LocaleProvider";
import { LoadingSkeleton } from "../ui/LoadingSkeleton";
import { confirmDialog } from "../ui/ConfirmDialog";
import { useToken, MasterPanel } from "./shared";

export function MasterDataCompanyPanel() {
  const {
    getCompanyProfile,
    createCompanyProfile,
    updateCompanyProfile,
    deleteCompanyProfile,
  } = useCompanyProfileApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [profile, setProfile] = useState<Awaited<
    ReturnType<typeof getCompanyProfile>
  > | null>(null);
  const [missing, setMissing] = useState(false);
  const [legalName, setLegalName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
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
  }, [token, getCompanyProfile]);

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
      message.success(t("common.saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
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
        legalCountry: "VN",
      });
      setProfile(created);
      setMissing(false);
      message.success(t("common.createdSuccess"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  function removeProfile() {
    if (!profile) return;
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: `${profile.legalName} — ${t("company.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await deleteCompanyProfile(profile.id);
        setProfile(null);
        setMissing(true);
        setLegalName("");
        setTaxId("");
        setAddress("");
        setCity("");
        message.success(t("master.deletedSuccess"));
      },
    });
  }

  const fields = (
    <>
      <Row gutter={16}>
        <Col xs={24} md={12}>
          <Form.Item label={t("suppliers.legalName")} required>
            <Input
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              required
            />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item label={t("suppliers.field.tax")} required>
            <Input
              value={taxId}
              onChange={(e) => setTaxId(e.target.value)}
              required
            />
          </Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col xs={24} md={16}>
          <Form.Item label={t("suppliers.legalAddress")} required>
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item label={t("master.field.city")} required>
            <Input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required
            />
          </Form.Item>
        </Col>
      </Row>
    </>
  );

  return (
    <MasterPanel title={t("master.company")} error={error}>
      {missing && !profile ? (
        <form onSubmit={(e) => void createProfile(e)}>
          <Form layout="vertical" component={false}>
            {fields}
            <Button
              type="primary"
              htmlType="submit"
              loading={busy}
              disabled={busy}
            >
              {t("company.createProfile")}
            </Button>
          </Form>
        </form>
      ) : !profile ? (
        <LoadingSkeleton
          variant="form"
          showHeader={false}
          formFields={4}
          showActions={false}
        />
      ) : (
        <form onSubmit={(e) => void save(e)}>
          <Form layout="vertical" component={false}>
            {fields}
            <Flex justify="space-between" wrap="wrap" gap="small">
              <Button
                danger
                type="default"
                disabled={busy}
                onClick={removeProfile}
              >
                {t("suppliers.delete")}
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={busy}
                disabled={busy}
              >
                {t("common.save")}
              </Button>
            </Flex>
          </Form>
        </form>
      )}
    </MasterPanel>
  );
}
