import { useCostCentersApi, type CostCenter } from "../../api/cost-centers";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { DownloadOutlined, UploadOutlined } from "@ant-design/icons";
import { Link } from "react-router-dom";
import {
  downloadMasterDataImportTemplate,
  useUploadMasterDataImportMutation,
} from "../../api/master-data-imports";
import { App as AntApp, Button, Drawer, Flex, Form, Input, Select } from "antd";
import { useI18n } from "../../i18n/LocaleProvider";
import { Badge } from "../ui/Badge";
import { confirmDialog } from "../ui/ConfirmDialog";
import {
  useToken,
  MasterPanel,
  MasterToolbar,
  RowActions,
  DataTable,
} from "./shared";
import { KeywordSearchPanel } from "../ui/CollapsibleSearchPanel";

export function MasterDataCostCentersPanel() {
  const {
    listCostCenters,
    listCostCentersPaged,
    createCostCenter,
    updateCostCenter,
    deleteCostCenter,
  } = useCostCentersApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<CostCenter[]>([]);
  /** Full list for parent labels/options (the table itself is server-paged). */
  const [lookups, setLookups] = useState<CostCenter[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<CostCenter | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const [uploadCostCenterImport, uploadState] =
    useUploadMasterDataImportMutation();

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [res, all] = await Promise.all([
        listCostCentersPaged({
          page,
          limit: pageSize,
          search: keyword.trim() || undefined,
        }),
        listCostCenters(),
      ]);
      setRows(res.data);
      setTotal(res.meta.total);
      setLookups(all);
      if (res.data.length === 0 && res.meta.total > 0 && page > 1)
        setPage(page - 1);
    } finally {
      setLoading(false);
    }
  }, [token, page, pageSize, keyword, listCostCentersPaged, listCostCenters]);

  async function onImportFile(file?: File): Promise<void> {
    if (!file) return;
    try {
      const job = await uploadCostCenterImport({
        entity: "cost-centers",
        file,
      }).unwrap();
      message.success(`Import job ${job.id} queued`);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Could not upload import file",
      );
    }
  }

  async function onDownloadTemplate(): Promise<void> {
    try {
      await downloadMasterDataImportTemplate("cost-centers");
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
        "cost-centers"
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

  const parentLabel = (id: string | null) =>
    id ? (lookups.find((r) => r.id === id)?.name ?? "—") : "—";

  function resetForm() {
    setEditing(null);
    setCode("");
    setName("");
    setParentId(undefined);
  }

  function openCreate() {
    resetForm();
    setDrawerOpen(true);
  }

  function openEdit(row: CostCenter) {
    setEditing(row);
    setCode(row.code);
    setName(row.name);
    setParentId(row.parentId ?? undefined);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    resetForm();
  }

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      if (editing) {
        await updateCostCenter(editing.id, {
          name: name.trim(),
          parentId: parentId ?? null,
        });
        message.success(t("common.updatedSuccess"));
      } else {
        await createCostCenter({
          code: code.trim(),
          name: name.trim(),
          parentId,
        });
        message.success(t("common.createdSuccess"));
      }
      closeDrawer();
      if (!editing && page !== 1) setPage(1);
      else await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  function removeCenter(row: CostCenter) {
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: `${row.code} · ${row.name} — ${t("master.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await deleteCostCenter(row.id);
        message.success(t("master.deletedSuccess"));
        await load();
      },
    });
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
      <MasterPanel title={t("master.costCenters")} error={error}>
        <MasterToolbar
          count={total}
          onCreate={openCreate}
          createLabel={t("costCenters.add")}
          onRefresh={() => void load()}
          refreshLoading={loading}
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
              <Link to="/buyer/master/import-history?entityType=cost-centers">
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
            t("employees.parentUnit"),
            t("common.status"),
            "",
          ]}
          loading={loading}
          rows={rows.map((r) => [
            r.code,
            r.name,
            parentLabel(r.parentId),
            <Badge key={r.id} status={r.status} />,
            <RowActions
              key={`${r.id}-actions`}
              onEdit={() => openEdit(r)}
              onDelete={() => removeCenter(r)}
            />,
          ])}
        />

        <Drawer
          title={editing ? t("common.edit") : t("costCenters.add")}
          open={drawerOpen}
          onClose={closeDrawer}
          width={420}
        >
          <form onSubmit={(e) => void submit(e)}>
            <Form layout="vertical" component={false}>
              <Form.Item label={t("master.field.code")} required>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                  disabled={editing != null}
                />
              </Form.Item>
              <Form.Item label={t("master.field.name")} required>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </Form.Item>
              <Form.Item label={t("employees.parentUnit")}>
                <Select
                  value={parentId}
                  onChange={setParentId}
                  allowClear
                  placeholder={t("employees.parentUnit")}
                  style={{ width: "100%" }}
                  options={lookups
                    .filter((r) => r.id !== editing?.id)
                    .map((r) => ({
                      value: r.id,
                      label: `${r.code} · ${r.name}`,
                    }))}
                />
              </Form.Item>
            </Form>
            <Flex justify="flex-end" gap="small">
              <Button onClick={closeDrawer} disabled={busy}>
                {t("common.cancel")}
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                disabled={busy}
                loading={busy}
              >
                {editing ? t("common.save") : t("costCenters.add")}
              </Button>
            </Flex>
          </form>
        </Drawer>
      </MasterPanel>
    </>
  );
}
