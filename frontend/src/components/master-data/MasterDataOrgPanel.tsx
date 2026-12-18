import { useOrganizationApi, type OrgUnit } from "../../api/organization";
import { useCallback, useEffect, useState, type FormEvent } from "react";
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
import { OrgUnitType } from "../../types/enums";

export function MasterDataOrgPanel() {
  const { listOrgUnits, createOrgUnit, updateOrgUnit, deleteOrgUnit } =
    useOrganizationApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<OrgUnit[]>([]);
  /** Lookup list for the parent select (the table itself is server-paged). */
  const [lookups, setLookups] = useState<OrgUnit[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [type, setType] = useState<OrgUnitType>(OrgUnitType.Department);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<OrgUnit | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [res, lookupRes] = await Promise.all([
        listOrgUnits({
          page,
          limit: pageSize,
          search: keyword.trim() || undefined,
        }),
        listOrgUnits({ page: 1, limit: 200 }),
      ]);
      setRows(res.data);
      setTotal(res.meta.total);
      setLookups(lookupRes.data);
      if (res.data.length === 0 && res.meta.total > 0 && page > 1)
        setPage(page - 1);
    } finally {
      setLoading(false);
    }
  }, [token, page, pageSize, keyword, listOrgUnits]);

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

  const typeLabel = (value: string) =>
    value === OrgUnitType.Branch
      ? t("employees.branch")
      : t("employees.department");

  function resetForm() {
    setEditing(null);
    setType(OrgUnitType.Department);
    setCode("");
    setName("");
    setParentId(undefined);
  }

  function openCreate() {
    resetForm();
    setDrawerOpen(true);
  }

  function openEdit(row: OrgUnit) {
    setEditing(row);
    setType(row.type);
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
        await updateOrgUnit(editing.id, {
          type,
          code: code.trim(),
          name: name.trim(),
          parentId: parentId ?? null,
        });
        message.success(t("common.updatedSuccess"));
      } else {
        await createOrgUnit({
          type,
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

  function removeUnit(row: OrgUnit) {
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: `${row.code} · ${row.name} — ${t("master.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await deleteOrgUnit(row.id);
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
      <MasterPanel title={t("master.org")} error={error}>
        <MasterToolbar
          count={total}
          onCreate={openCreate}
          createLabel={t("org.addUnit")}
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
            t("employees.department"),
            t("master.field.code"),
            t("master.field.name"),
            t("common.status"),
            "",
          ]}
          loading={loading}
          rows={rows.map((r) => [
            typeLabel(r.type),
            r.code,
            r.name,
            <Badge key={r.id} status={r.status} />,
            <RowActions
              key={`${r.id}-actions`}
              onEdit={() => openEdit(r)}
              onDelete={() => removeUnit(r)}
            />,
          ])}
        />

        <Drawer
          title={editing ? t("org.editUnit") : t("org.addUnit")}
          open={drawerOpen}
          onClose={closeDrawer}
          width={420}
        >
          <form onSubmit={(e) => void submit(e)}>
            <Form layout="vertical" component={false}>
              <Form.Item label={t("employees.department")} required>
                <Select
                  value={type}
                  onChange={(v) => setType(v as OrgUnitType)}
                  style={{ width: "100%" }}
                  options={[
                    {
                      value: OrgUnitType.Department,
                      label: t("employees.department"),
                    },
                    { value: OrgUnitType.Branch, label: t("employees.branch") },
                  ]}
                />
              </Form.Item>
              <Form.Item label={t("master.field.code")} required>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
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
                {editing ? t("common.save") : t("org.addUnit")}
              </Button>
            </Flex>
          </form>
        </Drawer>
      </MasterPanel>
    </>
  );
}
