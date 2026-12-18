import {
  useEmployeesApi,
  type ApprovalDelegationRow,
} from "../../api/employees";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  App as AntApp,
  Button,
  DatePicker,
  Drawer,
  Flex,
  Form,
  Select,
} from "antd";
import dayjs from "dayjs";
import { useI18n } from "../../i18n/LocaleProvider";
import { confirmDialog } from "../ui/ConfirmDialog";
import {
  useToken,
  MasterPanel,
  MasterToolbar,
  RowActions,
  DataTable,
} from "./shared";
import { KeywordSearchPanel } from "../ui/CollapsibleSearchPanel";

export function MasterDataEmployeeDelegationsPanel() {
  const {
    listEmployeeDirectoryUsers,
    listApprovalDelegationsPaged,
    createApprovalDelegation,
    updateApprovalDelegation,
    deleteApprovalDelegation,
  } = useEmployeesApi();
  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [users, setUsers] = useState<
    Awaited<ReturnType<typeof listEmployeeDirectoryUsers>>
  >([]);
  const [delegations, setDelegations] = useState<ApprovalDelegationRow[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [delegatorId, setDelegatorId] = useState("");
  const [delegateId, setDelegateId] = useState("");
  const [delegationStart, setDelegationStart] = useState("");
  const [delegationEnd, setDelegationEnd] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ApprovalDelegationRow | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [directory, res] = await Promise.all([
        listEmployeeDirectoryUsers(),
        listApprovalDelegationsPaged({
          page,
          limit: pageSize,
          search: keyword.trim() || undefined,
        }),
      ]);
      setUsers(directory);
      setDelegations(res.data);
      setTotal(res.meta.total);
      if (res.data.length === 0 && res.meta.total > 0 && page > 1)
        setPage(page - 1);
    } finally {
      setLoading(false);
    }
  }, [
    token,
    page,
    pageSize,
    keyword,
    listEmployeeDirectoryUsers,
    listApprovalDelegationsPaged,
  ]);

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
    void load().catch((err) => setError(String(err)));
  }, [load]);

  useEffect(() => {
    if (!delegatorId && users[0]) setDelegatorId(users[0].id);
    if (!delegateId && users[1]) setDelegateId(users[1].id);
  }, [users, delegatorId, delegateId]);

  function resetForm() {
    setEditing(null);
    setDelegationStart("");
    setDelegationEnd("");
  }

  function openCreate() {
    resetForm();
    setDrawerOpen(true);
  }

  function openEdit(row: ApprovalDelegationRow) {
    setEditing(row);
    setDelegatorId(row.delegatorUserId);
    setDelegateId(row.delegateUserId);
    setDelegationStart(row.startsAt.slice(0, 16));
    setDelegationEnd(row.endsAt.slice(0, 16));
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    resetForm();
  }

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (
      !token ||
      !delegatorId ||
      !delegateId ||
      !delegationStart ||
      !delegationEnd
    )
      return;
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        await updateApprovalDelegation(editing.id, {
          delegatorUserId: delegatorId,
          delegateUserId: delegateId,
          startsAt: new Date(delegationStart).toISOString(),
          endsAt: new Date(delegationEnd).toISOString(),
          scope: "approval",
        });
        message.success(t("common.updatedSuccess"));
      } else {
        await createApprovalDelegation({
          delegatorUserId: delegatorId,
          delegateUserId: delegateId,
          startsAt: new Date(delegationStart).toISOString(),
          endsAt: new Date(delegationEnd).toISOString(),
          scope: "approval",
        });
        message.success(t("common.createdSuccess"));
      }
      closeDrawer();
      if (!editing && page !== 1) setPage(1);
      else await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delegation failed");
    } finally {
      setBusy(false);
    }
  }

  function removeDelegation(row: ApprovalDelegationRow) {
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: `${row.delegatorEmail} → ${row.delegateEmail} — ${t("master.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await deleteApprovalDelegation(row.id);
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
        placeholder="Email"
      />
      <MasterPanel title={t("master.employeeDelegations")} error={error}>
        <MasterToolbar
          count={total}
          onCreate={openCreate}
          createLabel={t("delegations.add")}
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
            t("delegations.delegator"),
            t("delegations.delegate"),
            t("delegations.start"),
            t("delegations.end"),
            t("workflows.scope"),
            "",
          ]}
          loading={loading}
          rows={delegations.map((row) => [
            row.delegatorEmail,
            row.delegateEmail,
            row.startsAt.slice(0, 10),
            row.endsAt.slice(0, 10),
            row.scope,
            <RowActions
              key={`${row.id}-actions`}
              onEdit={() => openEdit(row)}
              onDelete={() => removeDelegation(row)}
            />,
          ])}
        />

        <Drawer
          title={editing ? t("delegations.edit") : t("delegations.add")}
          open={drawerOpen}
          onClose={closeDrawer}
          width={420}
        >
          <form onSubmit={(event) => void submit(event)}>
            <Form layout="vertical" component={false}>
              <Form.Item label={t("delegations.delegator")} required>
                <Select
                  value={delegatorId}
                  onChange={setDelegatorId}
                  style={{ width: "100%" }}
                  options={users.map((user) => ({
                    value: user.id,
                    label: user.email,
                  }))}
                />
              </Form.Item>
              <Form.Item label={t("delegations.delegate")} required>
                <Select
                  value={delegateId}
                  onChange={setDelegateId}
                  style={{ width: "100%" }}
                  options={users.map((user) => ({
                    value: user.id,
                    label: user.email,
                  }))}
                />
              </Form.Item>
              <Form.Item label={t("delegations.start")} required>
                <DatePicker
                  showTime={{ format: "HH:mm" }}
                  format="YYYY-MM-DD HH:mm"
                  placeholder={t("delegations.start")}
                  style={{ width: "100%" }}
                  value={delegationStart ? dayjs(delegationStart) : null}
                  onChange={(value) =>
                    setDelegationStart(
                      value ? value.format("YYYY-MM-DDTHH:mm") : "",
                    )
                  }
                />
              </Form.Item>
              <Form.Item label={t("delegations.end")} required>
                <DatePicker
                  showTime={{ format: "HH:mm" }}
                  format="YYYY-MM-DD HH:mm"
                  placeholder={t("delegations.end")}
                  style={{ width: "100%" }}
                  value={delegationEnd ? dayjs(delegationEnd) : null}
                  onChange={(value) =>
                    setDelegationEnd(
                      value ? value.format("YYYY-MM-DDTHH:mm") : "",
                    )
                  }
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
                {editing ? t("common.save") : t("delegations.add")}
              </Button>
            </Flex>
          </form>
        </Drawer>
      </MasterPanel>
    </>
  );
}
