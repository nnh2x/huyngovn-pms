import {
  useUnitsOfMeasureApi,
  type UnitOfMeasure,
} from "../../api/units-of-measure";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  downloadMasterDataImportTemplate,
  useUploadMasterDataImportMutation,
} from "../../api/master-data-imports";
import {
  App as AntApp,
  Button,
  Drawer,
  Flex,
  Form,
  Input,
  InputNumber,
  Select,
} from "antd";
import {
  DownloadOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  SwapOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";
import { Badge } from "../ui/Badge";
import { confirmDialog } from "../ui/ConfirmDialog";
import {
  useToken,
  IconActionButton,
  MasterPanel,
  MasterToolbar,
  RowActions,
  DataTable,
  SectionTitle,
} from "./shared";
import { KeywordSearchPanel } from "../ui/CollapsibleSearchPanel";

export function MasterDataUomPanel() {
  const {
    listUnitsOfMeasure,
    listUnitsOfMeasurePaged,
    createUnitOfMeasure,
    updateUnitOfMeasure,
    deleteUnitOfMeasure,
    listUomConversionsPaged,
    createUomConversion,
    deleteUomConversion,
  } = useUnitsOfMeasureApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<UnitOfMeasure[]>([]);
  /** Full unit list for conversion selects / code labels (tables are server-paged). */
  const [unitLookups, setUnitLookups] = useState<UnitOfMeasure[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [conversions, setConversions] = useState<
    Awaited<ReturnType<typeof listUomConversionsPaged>>["data"]
  >([]);
  const [convPage, setConvPage] = useState(1);
  const [convPageSize, setConvPageSize] = useState(20);
  const [convTotal, setConvTotal] = useState(0);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [fromUomId, setFromUomId] = useState("");
  const [toUomId, setToUomId] = useState("");
  const [factor, setFactor] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [unitDrawerOpen, setUnitDrawerOpen] = useState(false);
  const [conversionDrawerOpen, setConversionDrawerOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<UnitOfMeasure | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const [uploadUomImport, uploadState] = useUploadMasterDataImportMutation();

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [unitsRes, convRes, allUnits] = await Promise.all([
        listUnitsOfMeasurePaged({
          page,
          limit: pageSize,
          search: keyword.trim() || undefined,
        }),
        listUomConversionsPaged({ page: convPage, limit: convPageSize }),
        listUnitsOfMeasure(),
      ]);
      setRows(unitsRes.data);
      setTotal(unitsRes.meta.total);
      setConversions(convRes.data);
      setConvTotal(convRes.meta.total);
      setUnitLookups(allUnits);
      if (unitsRes.data.length === 0 && unitsRes.meta.total > 0 && page > 1)
        setPage(page - 1);
      if (convRes.data.length === 0 && convRes.meta.total > 0 && convPage > 1)
        setConvPage(convPage - 1);
    } finally {
      setLoading(false);
    }
  }, [
    token,
    page,
    pageSize,
    keyword,
    convPage,
    convPageSize,
    listUnitsOfMeasurePaged,
    listUomConversionsPaged,
    listUnitsOfMeasure,
  ]);

  async function onImportFile(file?: File): Promise<void> {
    if (!file) return;
    try {
      const job = await uploadUomImport({ entity: "uom", file }).unwrap();
      message.success(`Import job ${job.id} queued`);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Could not upload import file",
      );
    }
  }

  async function onDownloadTemplate(): Promise<void> {
    try {
      await downloadMasterDataImportTemplate("uom");
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : "Could not download import template",
      );
    }
  }

  useEffect(() => {
    const onImportComplete = (event: Event) => {
      if (
        (event as CustomEvent<{ entityType: string }>).detail.entityType ===
        "uom"
      )
        void load();
    };
    window.addEventListener("master-data-import-complete", onImportComplete);
    return () =>
      window.removeEventListener(
        "master-data-import-complete",
        onImportComplete,
      );
  }, [load]);

  function applySearch() {
    setKeyword(keywordDraft.trim());
    setPage(1);
  }

  function resetSearch() {
    setKeywordDraft("");
    setKeyword("");
    setPage(1);
  }

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  useEffect(() => {
    if (!fromUomId && unitLookups[0]) setFromUomId(unitLookups[0].id);
    if (!toUomId && unitLookups[1]) setToUomId(unitLookups[1].id);
  }, [unitLookups, fromUomId, toUomId]);

  const codeById = (id: string) =>
    unitLookups.find((r) => r.id === id)?.code ?? id.slice(0, 8);

  function resetUnitForm() {
    setEditingUnit(null);
    setCode("");
    setName("");
  }

  function openCreateUnit() {
    resetUnitForm();
    setUnitDrawerOpen(true);
  }

  function openEditUnit(unit: UnitOfMeasure) {
    setEditingUnit(unit);
    setCode(unit.code);
    setName(unit.name);
    setUnitDrawerOpen(true);
  }

  function closeUnitDrawer() {
    setUnitDrawerOpen(false);
    resetUnitForm();
  }

  async function submitUnit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      if (editingUnit) {
        await updateUnitOfMeasure(editingUnit.id, { name: name.trim() });
        message.success(t("common.updatedSuccess"));
      } else {
        await createUnitOfMeasure({ code: code.trim(), name: name.trim() });
        message.success(t("common.createdSuccess"));
      }
      closeUnitDrawer();
      if (!editingUnit && page !== 1) setPage(1);
      else await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  function removeUnit(unit: UnitOfMeasure) {
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: `${unit.code} · ${unit.name} — ${t("master.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await deleteUnitOfMeasure(unit.id);
        message.success(t("master.deletedSuccess"));
        await load();
      },
    });
  }

  async function submitConversion(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token || !fromUomId || !toUomId) return;
    setBusy(true);
    try {
      await createUomConversion({
        fromUomId,
        toUomId,
        factor: Number(factor),
      });
      setConversionDrawerOpen(false);
      message.success(t("common.createdSuccess"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conversion failed");
    } finally {
      setBusy(false);
    }
  }

  function removeConversion(id: string) {
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: t("master.deleteConfirmDesc"),
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await deleteUomConversion(id);
        message.success(t("master.deletedSuccess"));
        await load();
      },
    });
  }

  async function toggleUom(id: string, status: string): Promise<void> {
    if (!token) return;
    const next = status === "active" ? "inactive" : "active";
    setBusy(true);
    try {
      await updateUnitOfMeasure(id, { status: next });
      message.success(t("common.updatedSuccess"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <KeywordSearchPanel
        value={keywordDraft}
        onChange={setKeywordDraft}
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
        placeholder={`${t("master.field.code")} / ${t("master.field.name")}`}
      />
      <MasterPanel title={t("master.uom")} error={error}>
        <MasterToolbar
          onRefresh={() => void load()}
          refreshLoading={loading}
          onCreate={openCreateUnit}
          createLabel={t("uom.addUnit")}
          extra={
            <>
              <Button
                icon={<DownloadOutlined />}
                onClick={() => void onDownloadTemplate()}
              >
                Download template
              </Button>
              <Button
                icon={<UploadOutlined />}
                loading={uploadState.isLoading}
                onClick={() => importFileRef.current?.click()}
              >
                Import Excel
              </Button>
              <Link to="/buyer/master/import-history?entityType=uom">
                Import history
              </Link>
              <input
                ref={importFileRef}
                hidden
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  void onImportFile(file);
                }}
              />
              <IconActionButton
                icon={<SwapOutlined />}
                label={t("uom.addConversion")}
                onClick={() => setConversionDrawerOpen(true)}
              />
            </>
          }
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
            t("common.status"),
            "",
          ]}
          loading={loading}
          rows={rows.map((r) => [
            r.code,
            r.name,
            <Badge key={r.id} status={r.status} />,
            <RowActions
              key={`${r.id}-actions`}
              onEdit={() => openEditUnit(r)}
              onDelete={() => removeUnit(r)}
            >
              <IconActionButton
                size="small"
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
                onClick={() => void toggleUom(r.id, r.status)}
              />
            </RowActions>,
          ])}
        />

        <SectionTitle>{t("uom.conversions")}</SectionTitle>
        <DataTable
          className="enterprise-table--secondary"
          pagination={{
            current: convPage,
            pageSize: convPageSize,
            total: convTotal,
          }}
          onPageChange={(p, s) => {
            setConvPage(p);
            setConvPageSize(s);
          }}
          headers={[
            t("master.field.fromUom"),
            t("master.field.toUom"),
            t("master.field.factor"),
            "",
          ]}
          loading={loading}
          rows={conversions.map((c) => [
            codeById(c.fromUomId),
            codeById(c.toUomId),
            c.factor,
            <RowActions
              key={`${c.id}-actions`}
              onDelete={() => removeConversion(c.id)}
            />,
          ])}
        />

        <Drawer
          title={editingUnit ? t("common.edit") : t("uom.addUnit")}
          open={unitDrawerOpen}
          onClose={closeUnitDrawer}
          width={420}
        >
          <form onSubmit={(e) => void submitUnit(e)}>
            <Form layout="vertical" component={false}>
              <Form.Item label={t("master.field.code")} required>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                  disabled={editingUnit != null}
                />
              </Form.Item>
              <Form.Item label={t("master.field.name")} required>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </Form.Item>
            </Form>
            <Flex justify="flex-end" gap="small">
              <Button onClick={closeUnitDrawer} disabled={busy}>
                {t("common.cancel")}
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                disabled={busy}
                loading={busy}
              >
                {editingUnit ? t("common.save") : t("uom.addUnit")}
              </Button>
            </Flex>
          </form>
        </Drawer>

        <Drawer
          title={t("uom.addConversion")}
          open={conversionDrawerOpen}
          onClose={() => setConversionDrawerOpen(false)}
          width={420}
        >
          <form onSubmit={(e) => void submitConversion(e)}>
            <Form layout="vertical" component={false}>
              <Form.Item label={t("master.field.fromUom")} required>
                <Select
                  value={fromUomId}
                  onChange={setFromUomId}
                  style={{ width: "100%" }}
                  options={unitLookups.map((r) => ({
                    value: r.id,
                    label: r.code,
                  }))}
                />
              </Form.Item>
              <Form.Item label={t("master.field.toUom")} required>
                <Select
                  value={toUomId}
                  onChange={setToUomId}
                  style={{ width: "100%" }}
                  options={unitLookups.map((r) => ({
                    value: r.id,
                    label: r.code,
                  }))}
                />
              </Form.Item>
              <Form.Item label={t("master.field.factor")} required>
                <InputNumber
                  min={0}
                  value={Number(factor) || 0}
                  onChange={(v) => setFactor(v != null ? String(v) : "1")}
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </Form>
            <Flex justify="flex-end" gap="small">
              <Button
                onClick={() => setConversionDrawerOpen(false)}
                disabled={busy}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                disabled={busy}
                loading={busy}
              >
                {t("uom.addConversion")}
              </Button>
            </Flex>
          </form>
        </Drawer>
      </MasterPanel>
    </>
  );
}
