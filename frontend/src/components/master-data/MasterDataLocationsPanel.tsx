import {
  useDeliveryLocationsApi,
  type DeliveryLocationListItem,
} from "../../api/delivery-locations";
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
import { App as AntApp, Drawer, Flex, Form, Input } from "antd";
import { Button } from "antd";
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

export function MasterDataLocationsPanel() {
  const {
    listDeliveryLocationsPaged,
    createDeliveryLocation,
    updateDeliveryLocation,
    deleteDeliveryLocation,
  } = useDeliveryLocationsApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<DeliveryLocationListItem[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<DeliveryLocationListItem | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const [uploadLocationImport, uploadState] =
    useUploadMasterDataImportMutation();

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await listDeliveryLocationsPaged({
        page,
        limit: pageSize,
        search: keyword.trim() || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
      if (res.data.length === 0 && res.meta.total > 0 && page > 1)
        setPage(page - 1);
    } finally {
      setLoading(false);
    }
  }, [token, page, pageSize, keyword, listDeliveryLocationsPaged]);

  function applySearch() {
    setKeyword(keywordDraft.trim());
    setPage(1);
  }

  function resetSearch() {
    setKeywordDraft("");
    setKeyword("");
    setPage(1);
  }

  async function onImportFile(file?: File): Promise<void> {
    if (!file) return;
    try {
      const job = await uploadLocationImport({
        entity: "locations",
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
      await downloadMasterDataImportTemplate("locations");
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
        "locations"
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

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  function resetForm() {
    setEditing(null);
    setCode("");
    setName("");
    setAddress("");
    setCity("");
  }

  function openCreate() {
    resetForm();
    setDrawerOpen(true);
  }

  function openEdit(row: DeliveryLocationListItem) {
    setEditing(row);
    setCode(row.code ?? "");
    setName(row.name);
    setAddress(row.addressLine1 ?? "");
    setCity(row.city ?? "");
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
        await updateDeliveryLocation(editing.id, {
          name: name.trim(),
          addressLine1: address.trim(),
          city: city.trim(),
        });
        message.success(t("common.updatedSuccess"));
      } else {
        await createDeliveryLocation({
          code: code.trim(),
          name: name.trim(),
          addressLine1: address.trim(),
          city: city.trim(),
          country: "VN",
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

  function removeLocation(row: DeliveryLocationListItem) {
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: `${row.code ?? ""} · ${row.name} — ${t("master.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await deleteDeliveryLocation(row.id);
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
      <MasterPanel title={t("master.locations")} error={error}>
        <MasterToolbar
          count={total}
          onCreate={openCreate}
          createLabel={t("locations.add")}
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
              <Link to="/buyer/master/import-history?entityType=locations">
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
            t("master.field.address"),
            t("master.field.city"),
            t("common.status"),
            "",
          ]}
          loading={loading}
          rows={rows.map((r) => [
            r.code ?? "—",
            r.name,
            r.addressLine1 ?? "—",
            r.city ?? "—",
            <Badge key={r.id} status={r.status} />,
            <RowActions
              key={`${r.id}-actions`}
              onEdit={() => openEdit(r)}
              onDelete={() => removeLocation(r)}
            />,
          ])}
        />

        <Drawer
          title={editing ? t("common.edit") : t("locations.add")}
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
              <Form.Item label={t("master.field.address")} required>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                />
              </Form.Item>
              <Form.Item label={t("master.field.city")} required>
                <Input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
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
                {editing ? t("common.save") : t("locations.add")}
              </Button>
            </Flex>
          </form>
        </Drawer>
      </MasterPanel>
    </>
  );
}
