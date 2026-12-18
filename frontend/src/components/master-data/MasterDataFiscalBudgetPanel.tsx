import {
  useBudgetAccountsApi,
  type BudgetAccount,
} from "../../api/budget-accounts";
import { useCostCentersApi } from "../../api/cost-centers";
import { useOrganizationApi, type OrgUnit } from "../../api/organization";
import { useFiscalApi, type FiscalYear } from "../../api/fiscal";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useSearchParams } from "react-router-dom";
import {
  App as AntApp,
  Button,
  DatePicker,
  Drawer,
  Flex,
  Form,
  Input,
  Select,
} from "antd";
import {
  CollapsibleSearchPanel,
  FilterField,
  SearchFilterForm,
} from "../ui/CollapsibleSearchPanel";
import { RefreshButton } from "../ui/TableToolbar";
import {
  AccountBookOutlined,
  CalendarOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { useI18n } from "../../i18n/LocaleProvider";
import { formatMoney } from "../../utils/format";
import { TabStrip } from "../ui/TabStrip";
import { confirmDialog } from "../ui/ConfirmDialog";
import {
  useToken,
  IconActionButton,
  MasterPanel,
  MasterToolbar,
  RowActions,
  DataTable,
} from "./shared";

type OverspendPolicy = "block" | "warn" | "allow_with_approval";
type FiscalTab = "years" | "accounts";

/**
 * Fiscal master data split into two tabs (template-style TabStrip):
 * fiscal years on one tab, budget accounts on the other — each with its
 * own toolbar create button, edit/delete row actions and Drawer form.
 */
export function MasterDataFiscalBudgetPanel() {
  const {
    listBudgetAccountsPaged,
    createBudgetAccount,
    allocateBudgetAccount,
    updateBudgetAccount,
    deleteBudgetAccount,
  } = useBudgetAccountsApi();
  const { listCostCenters } = useCostCentersApi();
  const { listOrgUnits } = useOrganizationApi();
  const {
    listFiscalYears,
    listFiscalYearsPaged,
    createFiscalYear,
    updateFiscalYear,
    deleteFiscalYear,
  } = useFiscalApi();

  const token = useToken();
  const { t, locale } = useI18n();
  const { message } = AntApp.useApp();
  // Tab lives in the URL (?tab=years|accounts) so links/bookmarks open
  // the right tab, and each tab fetches its own data only when opened.
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: FiscalTab =
    searchParams.get("tab") === "accounts" ? "accounts" : "years";
  const setTab = (next: FiscalTab) =>
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set("tab", next);
        return params;
      },
      { replace: true },
    );
  const yearsLoadedRef = useRef(false);
  const [years, setYears] = useState<FiscalYear[]>([]);
  /** Full year list for the open-period select (tables are server-paged). */
  const [allYears, setAllYears] = useState<FiscalYear[]>([]);
  const [yearsPage, setYearsPage] = useState(1);
  const [yearsPageSize, setYearsPageSize] = useState(20);
  const [yearsTotal, setYearsTotal] = useState(0);
  const [yearsKeywordDraft, setYearsKeywordDraft] = useState("");
  const [yearsKeyword, setYearsKeyword] = useState("");
  const [fyCode, setFyCode] = useState("");
  const [fyStart, setFyStart] = useState("");
  const [fyEnd, setFyEnd] = useState("");
  const [periodId, setPeriodId] = useState("");
  const [accounts, setAccounts] = useState<BudgetAccount[]>([]);
  const [accountsPage, setAccountsPage] = useState(1);
  const [accountsPageSize, setAccountsPageSize] = useState(20);
  const [accountsTotal, setAccountsTotal] = useState(0);
  const [acctKeywordDraft, setAcctKeywordDraft] = useState("");
  const [acctKeyword, setAcctKeyword] = useState("");
  const [draftPeriodId, setDraftPeriodId] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [costCenters, setCostCenters] = useState<
    Awaited<ReturnType<typeof listCostCenters>>
  >([]);
  const [accountOrgUnitId, setAccountOrgUnitId] = useState("");
  const [accountCostCenterId, setAccountCostCenterId] = useState("");
  const [allocatedAmount, setAllocatedAmount] = useState("");
  const [threshold, setThreshold] = useState("1000.00");
  const [policy, setPolicy] = useState<OverspendPolicy>("block");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [yearDrawerOpen, setYearDrawerOpen] = useState(false);
  const [accountDrawerOpen, setAccountDrawerOpen] = useState(false);
  const [editingYear, setEditingYear] = useState<FiscalYear | null>(null);
  const [editingAccount, setEditingAccount] = useState<BudgetAccount | null>(
    null,
  );

  const tabs = useMemo(
    () => [
      {
        id: "years" as FiscalTab,
        label: t("fiscal.years"),
        icon: <CalendarOutlined />,
      },
      {
        id: "accounts" as FiscalTab,
        label: t("fiscal.accounts"),
        icon: <AccountBookOutlined />,
      },
    ],
    [t],
  );

  const reloadYears = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [res, all] = await Promise.all([
        listFiscalYearsPaged({
          page: yearsPage,
          limit: yearsPageSize,
          search: yearsKeyword.trim() || undefined,
        }),
        listFiscalYears(),
      ]);
      setYears(res.data);
      setYearsTotal(res.meta.total);
      setAllYears(all);
      if (res.data.length === 0 && res.meta.total > 0 && yearsPage > 1)
        setYearsPage(yearsPage - 1);
      const open = all.flatMap((yr) =>
        yr.periods.filter((p) => p.status === "open"),
      );
      if (open[0]) {
        setPeriodId(open[0].id);
        setDraftPeriodId(open[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [
    token,
    yearsPage,
    yearsPageSize,
    yearsKeyword,
    listFiscalYearsPaged,
    listFiscalYears,
  ]);

  // Fetch fiscal years when the Years tab opens (and once on a direct
  // deep link into Accounts, which needs the period list).
  useEffect(() => {
    if (tab === "years" || !yearsLoadedRef.current) {
      void reloadYears()
        .then(() => {
          yearsLoadedRef.current = true;
        })
        .catch((e) => setError(String(e)));
    }
  }, [tab, reloadYears]);

  // Budget accounts are fetched only while the Accounts tab is open.
  useEffect(() => {
    if (!token || tab !== "accounts") return;
    setAccountsLoading(true);
    void listBudgetAccountsPaged({
      fiscalPeriodId: periodId,
      page: accountsPage,
      limit: accountsPageSize,
      search: acctKeyword.trim() || undefined,
    })
      .then((res) => {
        setAccounts(res.data);
        setAccountsTotal(res.meta.total);
        if (res.data.length === 0 && res.meta.total > 0 && accountsPage > 1)
          setAccountsPage(accountsPage - 1);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setAccountsLoading(false));
  }, [
    token,
    periodId,
    tab,
    accountsPage,
    accountsPageSize,
    acctKeyword,
    listBudgetAccountsPaged,
  ]);

  useEffect(() => {
    if (!token || tab !== "accounts") return;
    void Promise.all([
      listOrgUnits({ page: 1, limit: 200 })
        .then((r) => r.data)
        .catch(() => [] as OrgUnit[]),
      listCostCenters().catch(() => []),
    ]).then(([units, centers]) => {
      setOrgUnits(units);
      setCostCenters(centers);
    });
  }, [token, tab, listOrgUnits, listCostCenters]);

  const reloadAccounts = useCallback(async () => {
    if (!token) return;
    const res = await listBudgetAccountsPaged({
      fiscalPeriodId: periodId,
      page: accountsPage,
      limit: accountsPageSize,
      search: acctKeyword.trim() || undefined,
    });
    setAccounts(res.data);
    setAccountsTotal(res.meta.total);
    if (res.data.length === 0 && res.meta.total > 0 && accountsPage > 1)
      setAccountsPage(accountsPage - 1);
  }, [
    token,
    periodId,
    accountsPage,
    accountsPageSize,
    acctKeyword,
    listBudgetAccountsPaged,
  ]);

  function applySearch() {
    if (tab === "years") {
      setYearsKeyword(yearsKeywordDraft.trim());
      setYearsPage(1);
    } else {
      setPeriodId(draftPeriodId);
      setAcctKeyword(acctKeywordDraft.trim());
      setAccountsPage(1);
    }
  }

  function resetSearch() {
    if (tab === "years") {
      setYearsKeywordDraft("");
      setYearsKeyword("");
      setYearsPage(1);
    } else {
      setDraftPeriodId("");
      setPeriodId("");
      setAcctKeywordDraft("");
      setAcctKeyword("");
      setAccountsPage(1);
    }
  }

  function resetYearForm() {
    setEditingYear(null);
    setFyCode("");
    setFyStart("");
    setFyEnd("");
  }

  function openCreateYear() {
    resetYearForm();
    setYearDrawerOpen(true);
  }

  function openEditYear(year: FiscalYear) {
    setEditingYear(year);
    setFyCode(year.code);
    setFyStart(year.startsOn);
    setFyEnd(year.endsOn);
    setYearDrawerOpen(true);
  }

  function closeYearDrawer() {
    setYearDrawerOpen(false);
    resetYearForm();
  }

  async function submitYear(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      if (editingYear) {
        await updateFiscalYear(editingYear.id, {
          code: fyCode.trim(),
          startsOn: fyStart,
          endsOn: fyEnd,
        });
        message.success(t("common.updatedSuccess"));
      } else {
        await createFiscalYear({
          code: fyCode.trim(),
          startsOn: fyStart,
          endsOn: fyEnd,
        });
        message.success(t("common.createdSuccess"));
      }
      closeYearDrawer();
      if (!editingYear && yearsPage !== 1) setYearsPage(1);
      else await reloadYears();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fiscal year failed");
    } finally {
      setBusy(false);
    }
  }

  function removeYear(year: FiscalYear) {
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: `${year.code} — ${t("master.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await deleteFiscalYear(year.id);
        message.success(t("master.deletedSuccess"));
        await reloadYears();
      },
    });
  }

  function resetAccountForm() {
    setEditingAccount(null);
    setCode("");
    setName("");
    setAccountOrgUnitId("");
    setAccountCostCenterId("");
    setAllocatedAmount("");
    setThreshold("1000.00");
    setPolicy("block");
  }

  function openCreateAccount() {
    resetAccountForm();
    setAccountDrawerOpen(true);
  }

  function openEditAccount(account: BudgetAccount) {
    setEditingAccount(account);
    setCode(account.code);
    setName(account.name);
    setAccountOrgUnitId(account.orgUnitId ?? "");
    setAccountCostCenterId(account.costCenterId ?? "");
    setAllocatedAmount(account.allocatedAmount ?? "");
    setThreshold(account.approvalThresholdAmount ?? "1000.00");
    setPolicy(account.overspendPolicy ?? "block");
    setAccountDrawerOpen(true);
  }

  function closeAccountDrawer() {
    setAccountDrawerOpen(false);
    resetAccountForm();
  }

  async function submitAccount(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token || !periodId) return;
    const amountText = allocatedAmount.trim().replace(/,/g, "");
    const amount = amountText ? Number(amountText) : 0;
    if (
      amountText &&
      (!/^\d+(\.\d{1,2})?$/.test(amountText) || !(amount > 0))
    ) {
      setError(t("fiscal.error.invalidAmount"));
      return;
    }
    const amountStr = amount > 0 ? amount.toFixed(2) : "";
    const alreadyAllocated = Number(editingAccount?.allocatedAmount ?? 0) > 0;
    setBusy(true);
    try {
      if (editingAccount) {
        await updateBudgetAccount(editingAccount.id, {
          code: code.trim(),
          name: name.trim(),
          approvalThresholdAmount: threshold,
          overspendPolicy: policy,
          orgUnitId: accountOrgUnitId || null,
          costCenterId: accountCostCenterId || null,
        });
        // Initial allocation can only be set once (later changes go
        // through the budget adjustment workflow on the backend).
        if (amountStr && !alreadyAllocated) {
          await allocateBudgetAccount(editingAccount.id, amountStr);
        }
        message.success(t("common.updatedSuccess"));
      } else {
        const created = await createBudgetAccount({
          fiscalPeriodId: periodId,
          code: code.trim(),
          name: name.trim(),
          approvalThresholdAmount: threshold,
          overspendPolicy: policy,
          orgUnitId: accountOrgUnitId || undefined,
          costCenterId: accountCostCenterId || undefined,
        });
        if (amountStr) {
          await allocateBudgetAccount(created.id, amountStr);
        }
        message.success(t("common.createdSuccess"));
      }
      closeAccountDrawer();
      if (!editingAccount && accountsPage !== 1) setAccountsPage(1);
      else await reloadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  function removeAccount(account: BudgetAccount) {
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: `${account.code} · ${account.name} — ${t("master.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await deleteBudgetAccount(account.id);
        message.success(t("master.deletedSuccess"));
        await reloadAccounts();
      },
    });
  }

  const openPeriods = allYears.flatMap((y) =>
    y.periods
      .filter((p) => p.status === "open")
      .map((p) => ({
        id: p.id,
        label: `${y.code} · ${p.granularity === "quarter" ? `Q${p.periodIndex}` : `P${p.periodIndex}`}`,
      })),
  );

  const policyLabel = (value?: string) =>
    value === "warn"
      ? t("fiscal.policyWarn")
      : value === "allow_with_approval"
        ? t("fiscal.policyAllow")
        : t("fiscal.policyBlock");

  return (
    <>
      <TabStrip
        tabs={tabs}
        activeId={tab}
        onChange={(id) => setTab(id as FiscalTab)}
      />

      <CollapsibleSearchPanel
        onSearch={applySearch}
        onReset={resetSearch}
        loading={tab === "years" ? loading : accountsLoading}
      >
        <SearchFilterForm>
          {tab === "years" ? (
            <FilterField label={t("master.field.code")}>
              <Input
                allowClear
                value={yearsKeywordDraft}
                onChange={(e) => setYearsKeywordDraft(e.target.value)}
                placeholder={t("master.field.code")}
              />
            </FilterField>
          ) : (
            <>
              <FilterField label={t("fiscal.openPeriod")}>
                <Select
                  value={draftPeriodId || undefined}
                  placeholder={t("budget.allPeriods")}
                  allowClear
                  onChange={(v) => setDraftPeriodId(v ?? "")}
                  options={openPeriods.map((p) => ({
                    value: p.id,
                    label: p.label,
                  }))}
                />
              </FilterField>
              <FilterField label={t("common.search")}>
                <Input
                  allowClear
                  value={acctKeywordDraft}
                  onChange={(e) => setAcctKeywordDraft(e.target.value)}
                  placeholder={`${t("master.field.code")} / ${t("master.field.name")}`}
                />
              </FilterField>
            </>
          )}
        </SearchFilterForm>
      </CollapsibleSearchPanel>

      {tab === "years" ? (
        <MasterPanel title={t("fiscal.years")} error={error}>
          <MasterToolbar
            count={yearsTotal}
            onCreate={openCreateYear}
            createLabel={t("fiscal.addYear")}
            onRefresh={() => void reloadYears()}
            refreshLoading={loading}
          />
          <DataTable
            pagination={{
              current: yearsPage,
              pageSize: yearsPageSize,
              total: yearsTotal,
            }}
            onPageChange={(p, s) => {
              setYearsPage(p);
              setYearsPageSize(s);
            }}
            headers={[t("master.field.yearCode"), t("fiscal.periods"), ""]}
            loading={loading}
            rows={years.map((y) => [
              y.code,
              String(y.periods.length),
              <RowActions
                key={`${y.id}-actions`}
                onEdit={() => openEditYear(y)}
                onDelete={() => removeYear(y)}
              />,
            ])}
          />
        </MasterPanel>
      ) : (
        <MasterPanel title={t("fiscal.accounts")} error={error}>
          <Flex
            align="flex-end"
            wrap="wrap"
            gap="middle"
            style={{ marginBottom: 16 }}
          >
            <RefreshButton
              onRefresh={() => void reloadAccounts()}
              loading={accountsLoading}
            />
            <IconActionButton
              type="primary"
              icon={<PlusOutlined />}
              label={t("fiscal.addAccount")}
              disabled={!periodId}
              onClick={openCreateAccount}
            />
          </Flex>
          <DataTable
            pagination={{
              current: accountsPage,
              pageSize: accountsPageSize,
              total: accountsTotal,
            }}
            onPageChange={(p, s) => {
              setAccountsPage(p);
              setAccountsPageSize(s);
            }}
            headers={[
              t("master.field.budgetCode"),
              t("master.field.name"),
              t("fiscal.field.department"),
              t("fiscal.field.allocatedAmount"),
              t("fiscal.field.availableAmount"),
              t("master.field.threshold"),
              t("fiscal.policy"),
              "",
            ]}
            loading={accountsLoading}
            rows={accounts.map((a) => [
              a.code,
              a.name,
              a.orgUnitId
                ? (() => {
                    const u = orgUnits.find((x) => x.id === a.orgUnitId);
                    return u
                      ? `${u.code} · ${u.name}`
                      : a.orgUnitId.slice(0, 8) + "…";
                  })()
                : t("fiscal.field.allDepartments"),
              formatMoney(a.allocatedAmount ?? "0", "VND", locale),
              formatMoney(
                (
                  Number(a.allocatedAmount ?? 0) -
                  Number(a.reservedAmount ?? 0) -
                  Number(a.committedAmount ?? 0) -
                  Number(a.consumedAmount ?? 0)
                ).toFixed(2),
                "VND",
                locale,
              ),
              a.approvalThresholdAmount
                ? formatMoney(a.approvalThresholdAmount, "VND", locale)
                : "—",
              policyLabel(a.overspendPolicy),
              <RowActions
                key={`${a.id}-actions`}
                onEdit={() => openEditAccount(a)}
                onDelete={() => removeAccount(a)}
              />,
            ])}
          />
        </MasterPanel>
      )}

      <Drawer
        title={editingYear ? t("fiscal.editYear") : t("fiscal.addYear")}
        open={yearDrawerOpen}
        onClose={closeYearDrawer}
        width={420}
      >
        <form onSubmit={(e) => void submitYear(e)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t("master.field.yearCode")} required>
              <Input
                placeholder="FY2026"
                value={fyCode}
                onChange={(e) => setFyCode(e.target.value)}
                required
              />
            </Form.Item>
            <Form.Item label={t("delegations.start")} required>
              <DatePicker
                format="YYYY-MM-DD"
                placeholder={t("delegations.start")}
                style={{ width: "100%" }}
                value={fyStart ? dayjs(fyStart) : null}
                onChange={(d) => setFyStart(d ? d.format("YYYY-MM-DD") : "")}
              />
            </Form.Item>
            <Form.Item label={t("delegations.end")} required>
              <DatePicker
                format="YYYY-MM-DD"
                placeholder={t("delegations.end")}
                style={{ width: "100%" }}
                value={fyEnd ? dayjs(fyEnd) : null}
                onChange={(d) => setFyEnd(d ? d.format("YYYY-MM-DD") : "")}
              />
            </Form.Item>
          </Form>
          <Flex justify="flex-end" gap="small">
            <Button onClick={closeYearDrawer} disabled={busy}>
              {t("common.cancel")}
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              disabled={busy}
              loading={busy}
            >
              {editingYear ? t("common.save") : t("fiscal.addYear")}
            </Button>
          </Flex>
        </form>
      </Drawer>

      <Drawer
        title={
          editingAccount ? t("fiscal.editAccount") : t("fiscal.addAccount")
        }
        open={accountDrawerOpen}
        onClose={closeAccountDrawer}
        width={420}
      >
        <form onSubmit={(e) => void submitAccount(e)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t("master.field.budgetCode")} required>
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
            <Form.Item label={t("fiscal.field.department")}>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                value={accountOrgUnitId || undefined}
                onChange={(v) => setAccountOrgUnitId(v ?? "")}
                placeholder={t("fiscal.field.allDepartments")}
                style={{ width: "100%" }}
                options={orgUnits
                  .filter((u) => !u.type || u.type === "department")
                  .map((u) => ({
                    value: u.id,
                    label: `${u.code} · ${u.name}`,
                  }))}
              />
            </Form.Item>
            <Form.Item label={t("nav.costCenters")}>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                value={accountCostCenterId || undefined}
                onChange={(v) => setAccountCostCenterId(v ?? "")}
                placeholder={t("fiscal.field.noCostCenter")}
                style={{ width: "100%" }}
                options={costCenters
                  .filter((c) => !c.status || c.status === "active")
                  .map((c) => ({
                    value: c.id,
                    label: `${c.code} · ${c.name}`,
                  }))}
              />
            </Form.Item>
            <Form.Item label={t("fiscal.field.allocatedAmount")}>
              <Input
                value={allocatedAmount}
                onChange={(e) => setAllocatedAmount(e.target.value)}
                inputMode="decimal"
                placeholder="0.00"
                disabled={
                  !!editingAccount &&
                  Number(editingAccount.allocatedAmount ?? 0) > 0
                }
              />
            </Form.Item>
            <Form.Item label={t("master.field.threshold")}>
              <Input
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                inputMode="decimal"
              />
            </Form.Item>
            <Form.Item label={t("fiscal.policy")}>
              <Select
                value={policy}
                onChange={(v) => setPolicy(v as OverspendPolicy)}
                style={{ width: "100%" }}
                options={[
                  { value: "block", label: t("fiscal.policyBlock") },
                  { value: "warn", label: t("fiscal.policyWarn") },
                  {
                    value: "allow_with_approval",
                    label: t("fiscal.policyAllow"),
                  },
                ]}
              />
            </Form.Item>
          </Form>
          <Flex justify="flex-end" gap="small">
            <Button onClick={closeAccountDrawer} disabled={busy}>
              {t("common.cancel")}
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              disabled={busy}
              loading={busy}
            >
              {editingAccount ? t("common.save") : t("fiscal.addAccount")}
            </Button>
          </Flex>
        </form>
      </Drawer>
    </>
  );
}
