import { useCallback, useEffect, useState, type FormEvent } from "react";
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
} from "antd";
import {
  CopyOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
} from "@ant-design/icons";
import { useProcurementTermsApi } from "../../api/procurement-terms";
import { useI18n } from "../../i18n/LocaleProvider";
import type { MessageKey } from "../../i18n/messages";
import type { DeliveryTerm } from "../../types/procurement-terms";
import { leadTimeSummary } from "../../types/procurement-terms";
import { formatDate } from "../../utils/format";
import { confirmDialog } from "../ui/ConfirmDialog";
import {
  CollapsibleSearchPanel,
  FilterField,
  SearchFilterForm,
} from "../ui/CollapsibleSearchPanel";
import { Badge } from "../ui/Badge";
import {
  DataTable,
  IconActionButton,
  MasterPanel,
  MasterToolbar,
  RowActions,
  SectionTitle,
  useToken,
} from "./shared";

const LEAD_UNIT_LABELS: Record<string, MessageKey> = {
  day: "terms.leadUnit.day",
  week: "terms.leadUnit.week",
  month: "terms.leadUnit.month",
};
const LEAD_BASIS_LABELS: Record<string, MessageKey> = {
  calendar_days: "terms.leadBasis.calendar_days",
  working_days: "terms.leadBasis.working_days",
};
const LEAD_TRIGGER_LABELS: Record<string, MessageKey> = {
  po_issued: "terms.trigger.po_issued",
  po_confirmed: "terms.trigger.po_confirmed",
  contract_signed: "terms.trigger.contract_signed",
  advance_payment_received: "terms.trigger.advance_payment_received",
  specification_approved: "terms.trigger.specification_approved",
  custom: "terms.trigger.custom",
};

export function MasterDataDeliveryTermsPanel() {
  const api = useProcurementTermsApi();
  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();

  const [rows, setRows] = useState<DeliveryTerm[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [draftSearch, setDraftSearch] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<DeliveryTerm | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [leadTimeDays, setLeadTimeDays] = useState<number | undefined>(
    undefined,
  );
  const [leadTimeUnit, setLeadTimeUnit] = useState<string | undefined>(
    undefined,
  );
  const [leadTimeBasis, setLeadTimeBasis] = useState<string | undefined>(
    undefined,
  );
  const [leadTimeTrigger, setLeadTimeTrigger] = useState<string | undefined>(
    undefined,
  );
  const [isDefault, setIsDefault] = useState(false);
  const [termStatus, setTermStatus] = useState<string>("active");

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [res] = await Promise.all([
        api.listDeliveryTerms({
          page,
          limit: pageSize,
          search: search.trim() || undefined,
          status: status || undefined,
        }),
      ]);
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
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
    setDraftSearch("");
    setDraftStatus("");
    setSearch("");
    setStatus("");
    setPage(1);
  }

  function resetForm() {
    setEditing(null);
    setCode("");
    setName("");
    setDescription("");
    setLeadTimeDays(undefined);
    setLeadTimeUnit(undefined);
    setLeadTimeBasis(undefined);
    setLeadTimeTrigger(undefined);
    setIsDefault(false);
    setTermStatus("active");
  }

  function openCreate() {
    resetForm();
    setDrawerOpen(true);
  }

  function openEdit(term: DeliveryTerm) {
    setEditing(term);
    setCode(term.code);
    setName(term.name);
    setDescription(term.description ?? "");
    setLeadTimeDays(term.leadTimeDays ?? undefined);
    setLeadTimeUnit(term.leadTimeUnit ?? undefined);
    setLeadTimeBasis(term.leadTimeBasis ?? undefined);
    setLeadTimeTrigger(term.leadTimeTrigger ?? undefined);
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
        isDefault,
        status: termStatus as "active" | "inactive",
      };
      if (editing) {
        await api.updateDeliveryTerm({ id: editing.id, body });
        message.success(t("common.updatedSuccess"));
      } else {
        await api.createDeliveryTerm({ code: code.trim(), ...body });
        message.success(t("common.createdSuccess"));
      }
      setDrawerOpen(false);
      if (!editing && page !== 1) setPage(1);
      else await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(term: DeliveryTerm) {
    setBusy(true);
    try {
      await api.updateDeliveryTerm({
        id: term.id,
        body: { status: term.status === "active" ? "inactive" : "active" },
      });
      message.success(t("common.updatedSuccess"));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function duplicate(term: DeliveryTerm) {
    setBusy(true);
    try {
      await api.duplicateDeliveryTerm({ id: term.id });
      message.success(t("common.createdSuccess"));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Duplicate failed");
    } finally {
      setBusy(false);
    }
  }

  function remove(term: DeliveryTerm) {
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: `${term.code} · ${term.name} — ${t("master.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await api.deleteDeliveryTerm(term.id);
        message.success(t("master.deletedSuccess"));
        await load();
      },
    });
  }

  const enumOptions = (map: Record<string, MessageKey>) =>
    Object.entries(map).map(([value, key]) => ({ value, label: t(key) }));

  return (
    <>
      <CollapsibleSearchPanel
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
      >
        <SearchFilterForm>
          <FilterField label={t("pr.search")}>
            <Input
              allowClear
              placeholder={`${t("master.field.code")} / ${t("master.field.name")}`}
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
            />
          </FilterField>
          <FilterField label={t("common.status")}>
            <Select
              allowClear
              value={draftStatus || undefined}
              placeholder={t("pr.filter.all")}
              onChange={(v) => setDraftStatus(v ?? "")}
              options={[
                { value: "active", label: t("status.active") },
                { value: "inactive", label: t("status.inactive") },
              ]}
            />
          </FilterField>
        </SearchFilterForm>
      </CollapsibleSearchPanel>

      <MasterPanel title={t("nav.deliveryTerms")} error={error}>
        <MasterToolbar
          count={total}
          onCreate={openCreate}
          createLabel={t("terms.addDeliveryTerm")}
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
            t("master.field.code"),
            t("master.field.name"),
            t("terms.field.leadTime"),
            t("terms.field.isDefault"),
            t("common.status"),
            "",
          ]}
          loading={loading}
          rows={rows.map((r) => [
            <strong key={`${r.id}-code`}>{r.code}</strong>,
            r.name,
            leadTimeSummary(r),
            r.isDefault ? (
              <Tag color="gold" key={`${r.id}-def`}>
                ★
              </Tag>
            ) : (
              "—"
            ),
            <Badge key={`${r.id}-status`} status={r.status} />,
            <RowActions
              key={`${r.id}-actions`}
              onEdit={() => openEdit(r)}
              onDelete={() => remove(r)}
            >
              <IconActionButton
                icon={<CopyOutlined />}
                label={t("terms.duplicate")}
                onClick={() => void duplicate(r)}
              />
              <IconActionButton
                icon={
                  r.status === "active" ? (
                    <PauseCircleOutlined />
                  ) : (
                    <PlayCircleOutlined />
                  )
                }
                label={
                  r.status === "active"
                    ? t("employees.deactivate")
                    : t("employees.activate")
                }
                danger={r.status === "active"}
                disabled={busy}
                onClick={() => void toggleStatus(r)}
              />
            </RowActions>,
          ])}
        />

        <Drawer
          title={editing ? t("common.edit") : t("terms.addDeliveryTerm")}
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          width={760}
          destroyOnHidden
        >
          <form onSubmit={(e) => void submit(e)}>
            <Form layout="vertical" component={false}>
              <Form.Item label={t("master.field.code")} required>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  disabled={!!editing}
                  required
                />
              </Form.Item>
              <Form.Item label={t("master.field.name")} required>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </Form.Item>
              <Form.Item label={t("terms.field.description")}>
                <Input.TextArea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Form.Item>

              <SectionTitle>{t("terms.field.leadTime")}</SectionTitle>
              <Space size="large" wrap>
                <Form.Item label={t("terms.field.leadTime")}>
                  <InputNumber
                    min={0}
                    value={leadTimeDays}
                    onChange={(v) => setLeadTimeDays(v ?? undefined)}
                    style={{ width: 140 }}
                  />
                </Form.Item>
                <Form.Item label={t("terms.field.leadTimeUnit")}>
                  <Select
                    allowClear
                    value={leadTimeUnit}
                    onChange={(v) => setLeadTimeUnit(v)}
                    options={enumOptions(LEAD_UNIT_LABELS)}
                    style={{ width: 160 }}
                  />
                </Form.Item>
                <Form.Item label={t("terms.field.leadTimeBasis")}>
                  <Select
                    allowClear
                    value={leadTimeBasis}
                    onChange={(v) => setLeadTimeBasis(v)}
                    options={enumOptions(LEAD_BASIS_LABELS)}
                    style={{ width: 180 }}
                  />
                </Form.Item>
                <Form.Item label={t("terms.field.leadTimeTrigger")}>
                  <Select
                    allowClear
                    value={leadTimeTrigger}
                    onChange={(v) => setLeadTimeTrigger(v)}
                    options={enumOptions(LEAD_TRIGGER_LABELS)}
                    style={{ width: 220 }}
                  />
                </Form.Item>
              </Space>

              <Space size="large" wrap>
                <Form.Item label={t("terms.field.isDefault")}>
                  <Switch checked={isDefault} onChange={setIsDefault} />
                </Form.Item>
                <Form.Item label={t("common.status")}>
                  <Select
                    value={termStatus}
                    onChange={setTermStatus}
                    style={{ width: 140 }}
                    options={[
                      { value: "active", label: t("status.active") },
                      { value: "inactive", label: t("status.inactive") },
                    ]}
                  />
                </Form.Item>
              </Space>
              <Typography.Text
                type="secondary"
                style={{ display: "block", marginBottom: 12 }}
              >
                {t("common.updated")}:{" "}
                {editing ? formatDate(editing.updatedAt) : "—"}
              </Typography.Text>
            </Form>
            <Flex justify="flex-end" gap="small">
              <Button onClick={() => setDrawerOpen(false)} disabled={busy}>
                {t("common.cancel")}
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                disabled={busy}
                loading={busy}
              >
                {t("common.save")}
              </Button>
            </Flex>
          </form>
        </Drawer>
      </MasterPanel>
    </>
  );
}
