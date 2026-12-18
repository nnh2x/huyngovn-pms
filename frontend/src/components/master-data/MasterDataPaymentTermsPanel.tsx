import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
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
  Table,
  Tag,
  Typography,
} from "antd";
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  CopyOutlined,
  DeleteOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { useProcurementTermsApi } from "../../api/procurement-terms";
import { useI18n } from "../../i18n/LocaleProvider";
import type { MessageKey } from "../../i18n/messages";
import type { PaymentMethod, PaymentTerm } from "../../types/procurement-terms";
import { paymentScheduleSummary } from "../../types/procurement-terms";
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

const TRIGGER_LABELS: Record<string, MessageKey> = {
  po_issued: "terms.trigger.po_issued",
  po_confirmed: "terms.trigger.po_confirmed",
  contract_signed: "terms.trigger.contract_signed",
  goods_shipped: "terms.trigger.goods_shipped",
  goods_received: "terms.trigger.goods_received",
  invoice_received: "terms.trigger.invoice_received",
  invoice_approved: "terms.trigger.invoice_approved",
  acceptance_completed: "terms.trigger.acceptance_completed",
  warranty_completed: "terms.trigger.warranty_completed",
  custom: "terms.trigger.custom",
};

type ScheduleDraft = {
  milestoneName: string;
  paymentPercentage: string;
  paymentTrigger: string;
  customTriggerDescription: string;
  dueDays: number;
  remark: string;
};

const emptySchedule = (): ScheduleDraft => ({
  milestoneName: "",
  paymentPercentage: "",
  paymentTrigger: "invoice_received",
  customTriggerDescription: "",
  dueDays: 0,
  remark: "",
});

export function MasterDataPaymentTermsPanel() {
  const api = useProcurementTermsApi();
  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();

  const [rows, setRows] = useState<PaymentTerm[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [draftSearch, setDraftSearch] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [draftType, setDraftType] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [paymentType, setPaymentType] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentTerm | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<string>("single");
  const [methodId, setMethodId] = useState<string | undefined>(undefined);
  const [earlyDiscount, setEarlyDiscount] = useState<string>("");
  const [earlyDays, setEarlyDays] = useState<number | undefined>(undefined);
  const [additionalTerms, setAdditionalTerms] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [termStatus, setTermStatus] = useState<string>("active");
  const [schedules, setSchedules] = useState<ScheduleDraft[]>([
    emptySchedule(),
  ]);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [res, meth] = await Promise.all([
        api.listPaymentTerms({
          page,
          limit: pageSize,
          search: search.trim() || undefined,
          status: status || undefined,
          paymentType: paymentType || undefined,
        }),
        api.listPaymentMethods({ activeOnly: true }),
      ]);
      setRows(res.data);
      setTotal(res.meta.total);
      setMethods(meth);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, page, pageSize, search, status, paymentType]);

  useEffect(() => {
    void load();
  }, [load]);

  function applySearch() {
    setSearch(draftSearch);
    setStatus(draftStatus);
    setPaymentType(draftType);
    setPage(1);
  }

  function resetSearch() {
    setDraftSearch("");
    setDraftStatus("");
    setDraftType("");
    setSearch("");
    setStatus("");
    setPaymentType("");
    setPage(1);
  }

  const methodById = useMemo(() => {
    const map = new Map<string, PaymentMethod>();
    for (const m of methods) map.set(m.id, m);
    return map;
  }, [methods]);

  const totalCents = useMemo(
    () =>
      schedules.reduce(
        (acc, s) => acc + Math.round((Number(s.paymentPercentage) || 0) * 100),
        0,
      ),
    [schedules],
  );
  const countValid =
    type === "single" ? schedules.length === 1 : schedules.length >= 2;
  const canSave =
    code.trim() !== "" &&
    name.trim() !== "" &&
    !!methodId &&
    totalCents === 10000 &&
    countValid &&
    schedules.every(
      (s) => s.milestoneName.trim() !== "" && Number(s.paymentPercentage) > 0,
    );

  function resetForm() {
    setEditing(null);
    setCode("");
    setName("");
    setDescription("");
    setType("single");
    setMethodId(methods[0]?.id);
    setEarlyDiscount("");
    setEarlyDays(undefined);
    setAdditionalTerms("");
    setIsDefault(false);
    setTermStatus("active");
    setSchedules([emptySchedule()]);
  }

  function openCreate() {
    resetForm();
    setDrawerOpen(true);
  }

  function openEdit(term: PaymentTerm) {
    setEditing(term);
    setCode(term.code);
    setName(term.name);
    setDescription(term.description ?? "");
    setType(term.paymentType);
    setMethodId(term.paymentMethodId);
    setEarlyDiscount(term.earlyPaymentDiscount ?? "");
    setEarlyDays(term.earlyPaymentDays ?? undefined);
    setAdditionalTerms(term.additionalTerms ?? "");
    setIsDefault(term.isDefault);
    setTermStatus(term.status);
    setSchedules(
      [...(term.schedules ?? [])]
        .sort((a, b) => a.sequence - b.sequence)
        .map((s) => ({
          milestoneName: s.milestoneName,
          paymentPercentage: s.paymentPercentage,
          paymentTrigger: s.paymentTrigger,
          customTriggerDescription: s.customTriggerDescription ?? "",
          dueDays: s.dueDays,
          remark: s.remark ?? "",
        })),
    );
    setDrawerOpen(true);
  }

  function moveSchedule(index: number, dir: -1 | 1) {
    setSchedules((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token || !canSave || !methodId) return;
    setBusy(true);
    try {
      const body = {
        name: name.trim(),
        description: description.trim() || undefined,
        paymentType: type,
        paymentMethodId: methodId,
        earlyPaymentDiscount: earlyDiscount || undefined,
        earlyPaymentDays: earlyDays,
        additionalTerms: additionalTerms.trim() || undefined,
        isDefault,
        status: termStatus,
        schedules: schedules.map((s, i) => ({
          sequence: i + 1,
          milestoneName: s.milestoneName.trim(),
          paymentPercentage: s.paymentPercentage,
          paymentTrigger: s.paymentTrigger,
          customTriggerDescription:
            s.paymentTrigger === "custom"
              ? s.customTriggerDescription.trim()
              : undefined,
          dueDays: s.dueDays,
          remark: s.remark.trim() || undefined,
        })),
      };
      if (editing) {
        await api.updatePaymentTerm({ id: editing.id, body });
        message.success(t("common.updatedSuccess"));
      } else {
        await api.createPaymentTerm({ code: code.trim(), ...body });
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

  async function toggleStatus(term: PaymentTerm) {
    setBusy(true);
    try {
      await api.updatePaymentTerm({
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

  async function duplicate(term: PaymentTerm) {
    setBusy(true);
    try {
      await api.duplicatePaymentTerm({ id: term.id });
      message.success(t("common.createdSuccess"));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Duplicate failed");
    } finally {
      setBusy(false);
    }
  }

  function remove(term: PaymentTerm) {
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: `${term.code} · ${term.name} — ${t("master.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await api.deletePaymentTerm(term.id);
        message.success(t("master.deletedSuccess"));
        await load();
      },
    });
  }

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
          <FilterField label={t("terms.field.paymentType")}>
            <Select
              allowClear
              value={draftType || undefined}
              placeholder={t("pr.filter.all")}
              onChange={(v) => setDraftType(v ?? "")}
              options={[
                { value: "single", label: t("terms.paymentType.single") },
                {
                  value: "installment",
                  label: t("terms.paymentType.installment"),
                },
              ]}
            />
          </FilterField>
        </SearchFilterForm>
      </CollapsibleSearchPanel>

      <MasterPanel title={t("nav.paymentTerms")} error={error}>
        <MasterToolbar
          count={total}
          onCreate={openCreate}
          createLabel={t("terms.addPaymentTerm")}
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
            t("terms.field.paymentType"),
            t("terms.field.paymentMethod"),
            t("terms.field.scheduleSummary"),
            t("terms.field.isDefault"),
            t("common.status"),
            t("common.updated"),
            "",
          ]}
          loading={loading}
          rows={rows.map((r) => [
            <strong key={`${r.id}-code`}>{r.code}</strong>,
            r.name,
            t(
              r.paymentType === "single"
                ? "terms.paymentType.single"
                : "terms.paymentType.installment",
            ),
            methodById.get(r.paymentMethodId)?.name ??
              `#${r.paymentMethodId.slice(0, 8)}`,
            paymentScheduleSummary(r.schedules),
            r.isDefault ? (
              <Tag color="gold" key={`${r.id}-def`}>
                ★
              </Tag>
            ) : (
              "—"
            ),
            <Badge key={`${r.id}-status`} status={r.status} />,
            formatDate(r.updatedAt),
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
          title={editing ? t("common.edit") : t("terms.addPaymentTerm")}
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          width={820}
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
              <Form.Item label={t("terms.field.paymentType")} required>
                <Select
                  value={type}
                  onChange={setType}
                  options={[
                    { value: "single", label: t("terms.paymentType.single") },
                    {
                      value: "installment",
                      label: t("terms.paymentType.installment"),
                    },
                  ]}
                />
              </Form.Item>
              <Form.Item label={t("terms.field.paymentMethod")} required>
                <Select
                  showSearch
                  optionFilterProp="label"
                  value={methodId}
                  onChange={setMethodId}
                  options={methods.map((m) => ({
                    value: m.id,
                    label: `${m.code} — ${m.name}`,
                  }))}
                />
              </Form.Item>
              <Form.Item label={t("terms.field.description")}>
                <Input.TextArea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Form.Item>
              <Space size="large" wrap>
                <Form.Item label={t("terms.field.earlyDiscount")}>
                  <InputNumber
                    min={0}
                    max={100}
                    value={
                      earlyDiscount === "" ? undefined : Number(earlyDiscount)
                    }
                    onChange={(v) =>
                      setEarlyDiscount(v == null ? "" : String(v))
                    }
                    style={{ width: 160 }}
                  />
                </Form.Item>
                <Form.Item label={t("terms.field.earlyDays")}>
                  <InputNumber
                    min={0}
                    value={earlyDays}
                    onChange={(v) => setEarlyDays(v ?? undefined)}
                    style={{ width: 140 }}
                  />
                </Form.Item>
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

              <SectionTitle>{t("terms.scheduleTitle")}</SectionTitle>
              <Table
                size="small"
                pagination={false}
                rowKey={(_, i) => String(i)}
                dataSource={schedules}
                columns={[
                  {
                    title: "#",
                    width: 40,
                    render: (_: unknown, __: ScheduleDraft, i: number) => i + 1,
                  },
                  {
                    title: t("terms.field.milestone"),
                    dataIndex: "milestoneName",
                    render: (v: string, __: ScheduleDraft, i: number) => (
                      <Input
                        value={v}
                        onChange={(e) =>
                          setSchedules((prev) =>
                            prev.map((s, si) =>
                              si === i
                                ? { ...s, milestoneName: e.target.value }
                                : s,
                            ),
                          )
                        }
                      />
                    ),
                  },
                  {
                    title: t("terms.field.percentage"),
                    width: 100,
                    render: (_: unknown, row: ScheduleDraft, i: number) => (
                      <InputNumber
                        min={0}
                        max={100}
                        value={
                          row.paymentPercentage === ""
                            ? undefined
                            : Number(row.paymentPercentage)
                        }
                        onChange={(v) =>
                          setSchedules((prev) =>
                            prev.map((s, si) =>
                              si === i
                                ? {
                                    ...s,
                                    paymentPercentage:
                                      v == null ? "" : String(v),
                                  }
                                : s,
                            ),
                          )
                        }
                        style={{ width: "100%" }}
                      />
                    ),
                  },
                  {
                    title: t("terms.field.trigger"),
                    width: 190,
                    render: (_: unknown, row: ScheduleDraft, i: number) => (
                      <Select
                        value={row.paymentTrigger}
                        onChange={(v: string) =>
                          setSchedules((prev) =>
                            prev.map((s, si) =>
                              si === i ? { ...s, paymentTrigger: v } : s,
                            ),
                          )
                        }
                        options={Object.entries(TRIGGER_LABELS).map(
                          ([value, key]) => ({
                            value,
                            label: t(key),
                          }),
                        )}
                        style={{ width: "100%" }}
                      />
                    ),
                  },
                  {
                    title: t("terms.field.dueDays"),
                    width: 90,
                    render: (_: unknown, row: ScheduleDraft, i: number) => (
                      <InputNumber
                        min={0}
                        value={row.dueDays}
                        onChange={(v) =>
                          setSchedules((prev) =>
                            prev.map((s, si) =>
                              si === i ? { ...s, dueDays: v ?? 0 } : s,
                            ),
                          )
                        }
                        style={{ width: "100%" }}
                      />
                    ),
                  },
                  {
                    title: "",
                    width: 110,
                    render: (_: unknown, __: ScheduleDraft, i: number) => (
                      <Space size={2}>
                        <Button
                          size="small"
                          type="text"
                          icon={<ArrowUpOutlined />}
                          disabled={i === 0}
                          onClick={() => moveSchedule(i, -1)}
                        />
                        <Button
                          size="small"
                          type="text"
                          icon={<ArrowDownOutlined />}
                          disabled={i === schedules.length - 1}
                          onClick={() => moveSchedule(i, 1)}
                        />
                        <Button
                          size="small"
                          type="text"
                          danger
                          icon={<DeleteOutlined />}
                          disabled={schedules.length === 1}
                          onClick={() =>
                            setSchedules((prev) =>
                              prev.filter((_, si) => si !== i),
                            )
                          }
                        />
                      </Space>
                    ),
                  },
                ]}
              />
              {schedules.some((s) => s.paymentTrigger === "custom") ? (
                <Form.Item label={t("terms.field.customTrigger")}>
                  <Input
                    value={
                      schedules.find((s) => s.paymentTrigger === "custom")
                        ?.customTriggerDescription ?? ""
                    }
                    onChange={(e) => {
                      const v = e.target.value;
                      setSchedules((prev) =>
                        prev.map((s) =>
                          s.paymentTrigger === "custom"
                            ? { ...s, customTriggerDescription: v }
                            : s,
                        ),
                      );
                    }}
                  />
                </Form.Item>
              ) : null}
              <Space style={{ marginTop: 10 }} wrap>
                <Button
                  icon={<PlusOutlined />}
                  onClick={() =>
                    setSchedules((prev) => [...prev, emptySchedule()])
                  }
                >
                  {t("terms.addSchedule")}
                </Button>
                <Typography.Text strong>
                  {t("terms.totalPercent")}:{" "}
                  {(totalCents / 100).toFixed(2).replace(/\.?0+$/, "") || "0"}%
                </Typography.Text>
                <Typography.Text
                  type={totalCents === 10000 ? "success" : "danger"}
                >
                  {t("terms.remainingPercent")}:{" "}
                  {((10000 - totalCents) / 100)
                    .toFixed(2)
                    .replace(/\.?0+$/, "") || "0"}
                  %
                </Typography.Text>
                <Typography.Text type="secondary">
                  {t("terms.summaryLabel")}:{" "}
                  {paymentScheduleSummary(
                    schedules.map((s, i) => ({
                      sequence: i + 1,
                      milestoneName: s.milestoneName || "—",
                      paymentPercentage: s.paymentPercentage || "0",
                      paymentTrigger: s.paymentTrigger,
                      dueDays: s.dueDays,
                    })),
                  )}
                </Typography.Text>
              </Space>

              <Form.Item
                label={t("terms.field.additionalTerms")}
                style={{ marginTop: 16 }}
              >
                <Input.TextArea
                  rows={3}
                  value={additionalTerms}
                  onChange={(e) => setAdditionalTerms(e.target.value)}
                />
              </Form.Item>
            </Form>
            <Flex justify="flex-end" gap="small" style={{ marginTop: 16 }}>
              <Button onClick={() => setDrawerOpen(false)} disabled={busy}>
                {t("common.cancel")}
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                disabled={busy || !canSave}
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
