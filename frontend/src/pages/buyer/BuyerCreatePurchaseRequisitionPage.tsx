import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  App as AntApp,
  Button,
  Checkbox,
  Collapse,
  DatePicker,
  Flex,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import type { TableColumnsType } from "antd";
import {
  DeleteOutlined,
  DownOutlined,
  PlusOutlined,
  RightOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  useBudgetAccountsApi,
  type BudgetAccount,
} from "../../api/budget-accounts";
import { useFiscalApi, type FiscalPeriod } from "../../api/fiscal";
import { useItemsApi } from "../../api/items";
import { useItemCategoriesApi } from "../../api/item-categories";
import { usePurchaseRequisitionsApi } from "../../api/purchase-requisitions";
import { useCurrenciesApi, type Currency } from "../../api/currencies";
import { useProcurementConfigApi } from "../../api/procurement-config";
import { useOrganizationApi, type OrgUnit } from "../../api/organization";
import {
  useDeliveryLocationsApi,
  type DeliveryLocationListItem,
} from "../../api/delivery-locations";
import { useEmployeesApi, type EmployeeProfileRow } from "../../api/employees";
import {
  useBudgetReportsApi,
  type BudgetReportRow,
} from "../../api/budget-reports";
import {
  useApprovalWorkflowsApi,
  type ApprovalWorkflowDetail,
} from "../../api/approval-workflows";
import { FormSection, FormWorkspace } from "../../components/layout/workspaces";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import { ApprovalStepsTree } from "../../components/approval/ApprovalStepsTree";
import { ErrorState } from "../../components/ui/ErrorState";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type { ItemCategory, ItemMaster } from "../../types/item";
import { formatMoney } from "../../utils/format";

type LineDraft = {
  lineNumber: number;
  lineType: "goods" | "service" | "delivery";
  deliveryLocationId?: string;
  allocations: {
    deliveryLocationId: string;
    quantity: string;
    deliveryFee: string;
  }[];
  budgetAccountId: string;
  itemMasterId: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  description: string;
  neededByDate: string;
};

/** Reference unit price carried in the item's technical specs, when present. */
function referenceUnitPrice(item: ItemMaster | undefined): string {
  const specs = item?.technicalSpecs ?? {};
  for (const key of [
    "referenceUnitPriceVnd",
    "unitPriceVnd",
    "referenceUnitPrice",
    "unitPrice",
    "defaultUnitPrice",
  ]) {
    const value = specs[key];
    const price = typeof value === "number" ? value : Number(value);
    if (Number.isFinite(price) && price > 0) return price.toFixed(2);
  }
  return "";
}

/** Line total = quantity x unit price (PR currency). Empty until both are set. */
function computeLineAmount(quantity: string, unitPrice: string): string {
  const qty = Number(quantity);
  const price = Number(unitPrice);
  if (
    !Number.isFinite(qty) ||
    !Number.isFinite(price) ||
    qty <= 0 ||
    price <= 0
  )
    return "";
  return (qty * price).toFixed(2);
}

export function BuyerCreatePurchaseRequisitionPage() {
  const { createPurchaseRequisition, submitPurchaseRequisition } =
    usePurchaseRequisitionsApi();
  const { listBudgetAccounts } = useBudgetAccountsApi();
  const { listFiscalYears } = useFiscalApi();
  const { listItems } = useItemsApi();
  const { listItemCategories } = useItemCategoriesApi();
  const { list: listCurrencies, listRates } = useCurrenciesApi();
  const { getProcurementConfig } = useProcurementConfigApi();
  const { listOrgUnits, listMemberships } = useOrganizationApi();
  const { listActiveDeliveryLocations } = useDeliveryLocationsApi();
  const { listEmployeeProfiles } = useEmployeesApi();
  const { getBudgetReportSummary } = useBudgetReportsApi();
  const { matchApprovalWorkflow } = useApprovalWorkflowsApi();
  const { message, notification } = AntApp.useApp();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const [periods, setPeriods] = useState<FiscalPeriod[]>([]);
  const [fiscalPeriodId, setFiscalPeriodId] = useState("");
  const [accounts, setAccounts] = useState<
    (BudgetAccount & { label: string })[]
  >([]);
  const [catalogItems, setCatalogItems] = useState<ItemMaster[]>([]);
  const [categories, setCategories] = useState<ItemCategory[]>([]);
  const [requisitionType, setRequisitionType] = useState<
    "goods" | "service" | "mixed"
  >("goods");
  const [title, setTitle] = useState("");
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [quotationCurrencies, setQuotationCurrencies] = useState<string[]>([
    "VND",
  ]);
  // Primary transaction currency = first selected. Only this currency
  // drives the exchange rate used for budget conversion (budgets are
  // in VND); the rest of the list merely widens what suppliers may quote in.
  const currency = quotationCurrencies[0] ?? "VND";
  const [baseCurrency, setBaseCurrency] = useState("VND");
  const [exchangeRate, setExchangeRate] = useState<number | null>(1);
  const [rateRows, setRateRows] = useState<
    {
      currency: string;
      rate: number | null;
      rateDate: string | null;
      source: string | null;
    }[]
  >([]);
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [orgLoading, setOrgLoading] = useState(true);
  const [profiles, setProfiles] = useState<EmployeeProfileRow[]>([]);
  const [deptMembers, setDeptMembers] = useState<EmployeeProfileRow[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [requesterId, setRequesterId] = useState("");
  const [orgUnitId, setOrgUnitId] = useState("");
  const [requireDeliveryPoint, setRequireDeliveryPoint] = useState(false);
  const [approvalPreview, setApprovalPreview] =
    useState<ApprovalWorkflowDetail | null>(null);
  const [approvalPreviewLoading, setApprovalPreviewLoading] = useState(false);
  const [approvalPreviewCollapsed, setApprovalPreviewCollapsed] =
    useState(false);
  const [deliveryLocations, setDeliveryLocations] = useState<
    DeliveryLocationListItem[]
  >([]);
  const [budgetRows, setBudgetRows] = useState<BudgetReportRow[]>([]);
  const [expiresAt, setExpiresAt] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([
    {
      lineNumber: 1,
      lineType: "goods",
      budgetAccountId: "",
      itemMasterId: "",
      quantity: "1",
      unitPrice: "",
      amount: "",
      allocations: [],
      description: "Line 1",
      neededByDate: "",
    },
  ]);
  const [alsoSubmit, setAlsoSubmit] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session?.token) return;
    void listActiveDeliveryLocations()
      .then(setDeliveryLocations)
      .catch(() => setDeliveryLocations([]));
  }, [session?.token, listActiveDeliveryLocations]);

  useEffect(() => {
    if (!session?.token) return;
    void listEmployeeProfiles()
      .then(setProfiles)
      .catch(() => setProfiles([]));
  }, [session?.token, listEmployeeProfiles]);

  useEffect(() => {
    if (!session?.token) return;
    void Promise.all([listItems(), listItemCategories()])
      .then(([items, categoryRows]) => {
        setCatalogItems(items);
        setCategories(categoryRows);
      })
      .catch(() => setCatalogItems([]))
      .finally(() => setOptionsLoading(false));
  }, [session?.token, listItems, listItemCategories]);

  // Departments load independently: a currency/config failure must not
  // silently leave the requesting-department list empty.
  useEffect(() => {
    if (!session?.token) return;
    setOrgLoading(true);
    void listOrgUnits({ page: 1, limit: 200 })
      .then((orgResult) =>
        setOrgUnits(
          orgResult.data.filter(
            (unit) => !unit.status || unit.status === "active",
          ),
        ),
      )
      .catch(() => setOrgUnits([]))
      .finally(() => setOrgLoading(false));
  }, [session?.token, listOrgUnits]);

  // Requester options = employees assigned to the selected department.
  // Loaded when the department is chosen; the signed-in user is
  // preselected when they belong to that department.
  useEffect(() => {
    if (!session?.token || !orgUnitId) {
      setDeptMembers([]);
      setRequesterId("");
      return;
    }
    let cancelled = false;
    setMembersLoading(true);
    setRequesterId("");
    void listMemberships(orgUnitId)
      .then((members) => {
        if (cancelled) return;
        const ids = new Set(members.map((m) => m.userId));
        const options = profiles.filter((profile) => ids.has(profile.userId));
        setDeptMembers(options);
        const mine = options.find((p) => p.email === session.email);
        setRequesterId(
          mine ? mine.userId : options.length === 1 ? options[0].userId : "",
        );
      })
      .catch(() => {
        if (!cancelled) {
          setDeptMembers([]);
          setRequesterId("");
        }
      })
      .finally(() => {
        if (!cancelled) setMembersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [session?.token, session?.email, orgUnitId, profiles, listMemberships]);

  useEffect(() => {
    if (!session?.token) return;
    void Promise.all([
      listCurrencies({ page: 1, limit: 200 }),
      getProcurementConfig(),
    ])
      .then(([result, config]) => {
        const active = result.data.filter((row) => row.status === "active");
        setCurrencies(active);
        const base = config.defaultCurrency || "VND";
        setBaseCurrency(base);
        setQuotationCurrencies((prev) =>
          prev.length > 1 || prev[0] !== "VND"
            ? prev
            : [
                active.some((row) => row.code === base)
                  ? base
                  : (active[0]?.code ?? base),
              ],
        );
      })
      .catch(() => setCurrencies([]));
  }, [session?.token, listCurrencies, getProcurementConfig]);

  useEffect(() => {
    if (!session?.token || !currency || !baseCurrency) return;
    const selected = currencies.find((row) => row.code === currency);
    const base = currencies.find((row) => row.code === baseCurrency);
    if (currency === baseCurrency) {
      setExchangeRate(1);
      return;
    }
    if (!selected || !base) {
      setExchangeRate(null);
      return;
    }
    setExchangeRate(null);
    void listRates({ currencyId: selected.id, page: 1, limit: 200 })
      .then(({ data }) => {
        const direct = data.find(
          (row) =>
            row.fromCurrencyId === selected.id && row.toCurrencyId === base.id,
        );
        const inverse = data.find(
          (row) =>
            row.fromCurrencyId === base.id && row.toCurrencyId === selected.id,
        );
        setExchangeRate(
          direct
            ? Number(direct.rate)
            : inverse
              ? 1 / Number(inverse.rate)
              : null,
        );
      })
      .catch(() => setExchangeRate(null));
  }, [session?.token, currency, baseCurrency, currencies, listRates]);

  // Rate table next to the quotation-currency field: one row per
  // selected currency, resolved from the tenant rate directory the
  // same way as the primary budget rate (direct or inverse pair).
  // These are exactly the values snapshotted onto the PR on save.
  useEffect(() => {
    if (!session?.token || !baseCurrency) return;
    const base = currencies.find((row) => row.code === baseCurrency);
    let cancelled = false;
    void Promise.all(
      quotationCurrencies.map(async (code) => {
        if (code === baseCurrency) {
          return {
            currency: code,
            rate: 1,
            rateDate: new Date().toISOString().slice(0, 10),
            source: "same_currency",
          };
        }
        const source = currencies.find((row) => row.code === code);
        if (!source || !base) {
          return { currency: code, rate: null, rateDate: null, source: null };
        }
        try {
          const { data } = await listRates({
            currencyId: source.id,
            page: 1,
            limit: 200,
          });
          const direct = data.find(
            (row) =>
              row.fromCurrencyId === source.id && row.toCurrencyId === base.id,
          );
          const inverse = data.find(
            (row) =>
              row.fromCurrencyId === base.id && row.toCurrencyId === source.id,
          );
          const row = direct ?? inverse;
          if (!row)
            return { currency: code, rate: null, rateDate: null, source: null };
          return {
            currency: code,
            rate: direct ? Number(row.rate) : 1 / Number(row.rate),
            rateDate: row.rateDate,
            source: row.source,
          };
        } catch {
          return { currency: code, rate: null, rateDate: null, source: null };
        }
      }),
    ).then((rows) => {
      if (!cancelled) setRateRows(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [
    session?.token,
    quotationCurrencies,
    baseCurrency,
    currencies,
    listRates,
  ]);

  useEffect(() => {
    if (!session?.token) return;
    void (async () => {
      try {
        const years = await listFiscalYears();
        const open = years.flatMap((y) =>
          y.periods.filter((p) => p.status === "open"),
        );
        setPeriods(open);
        if (open[0]) setFiscalPeriodId(open[0].id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load fiscal");
      }
    })();
  }, [session?.token, listFiscalYears]);

  useEffect(() => {
    if (!session?.token || !fiscalPeriodId) return;
    setAccountsLoading(true);
    void (async () => {
      try {
        const [rows, report] = await Promise.all([
          listBudgetAccounts(fiscalPeriodId),
          getBudgetReportSummary({ fiscalPeriodId }),
        ]);
        setBudgetRows(report);
        setAccounts(
          rows.map((a) => ({
            ...a,
            id: a.id,
            label: `${a.code} — ${a.name}`,
          })),
        );
        if (rows[0]) {
          setLines((prev) =>
            prev.map((l) => ({
              ...l,
              budgetAccountId: l.budgetAccountId || rows[0]!.id,
            })),
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load budgets");
      } finally {
        setAccountsLoading(false);
      }
    })();
  }, [
    session?.token,
    fiscalPeriodId,
    listBudgetAccounts,
    getBudgetReportSummary,
  ]);

  // Budget accounts usable for the selected department: accounts
  // allocated to this department plus shared accounts (no department).
  const departmentAccounts = useMemo(
    () =>
      accounts.filter(
        (a) => !orgUnitId || !a.orgUnitId || a.orgUnitId === orgUnitId,
      ),
    [accounts, orgUnitId],
  );

  // Keep line budget accounts inside the selected department whenever
  // the department (or the account list) changes.
  useEffect(() => {
    if (departmentAccounts.length === 0) return;
    setLines((prev) =>
      prev.map((l) =>
        l.budgetAccountId &&
        departmentAccounts.some((a) => a.id === l.budgetAccountId)
          ? l
          : { ...l, budgetAccountId: departmentAccounts[0]!.id },
      ),
    );
  }, [departmentAccounts]);

  function updateAllocation(
    lineIndex: number,
    allocIndex: number,
    patch: Partial<{
      deliveryLocationId: string;
      quantity: string;
      deliveryFee: string;
    }>,
  ) {
    setLines((prev) =>
      prev.map((line, li) =>
        li === lineIndex
          ? {
              ...line,
              allocations: line.allocations.map((a, ai) =>
                ai === allocIndex ? { ...a, ...patch } : a,
              ),
            }
          : line,
      ),
    );
  }

  function addAllocation(lineIndex: number) {
    setLines((prev) =>
      prev.map((line, li) => {
        if (li !== lineIndex) return line;
        const allocated = line.allocations.reduce(
          (sum, a) => sum + (Number(a.quantity) || 0),
          0,
        );
        const remaining = Math.max(1, (Number(line.quantity) || 1) - allocated);
        return {
          ...line,
          allocations: [
            ...line.allocations,
            {
              deliveryLocationId: "",
              quantity: String(remaining),
              deliveryFee: "",
            },
          ],
        };
      }),
    );
  }

  function removeAllocation(lineIndex: number, allocIndex: number) {
    setLines((prev) =>
      prev.map((line, li) =>
        li === lineIndex
          ? {
              ...line,
              allocations: line.allocations.filter(
                (_, ai) => ai !== allocIndex,
              ),
            }
          : line,
      ),
    );
  }

  function addLine(): void {
    setLines((prev) => [
      ...prev,
      {
        lineNumber: prev.length + 1,
        lineType: "goods" as const,
        budgetAccountId: departmentAccounts[0]?.id ?? "",
        itemMasterId: "",
        quantity: "1",
        unitPrice: "",
        amount: "",
        allocations: requireDeliveryPoint
          ? [{ deliveryLocationId: "", quantity: "1", deliveryFee: "" }]
          : [],
        description: `Line ${prev.length + 1}`,
        neededByDate: "",
      },
    ]);
  }

  function removeLine(index: number): void {
    setLines((prev) =>
      prev
        .filter((_, i) => i !== index)
        .map((line, i) => ({ ...line, lineNumber: i + 1 })),
    );
  }

  function onItemPick(index: number, itemId: string): void {
    if (
      itemId &&
      lines.some((l, i) => i !== index && l.itemMasterId === itemId)
    ) {
      setError(t("pr.error.duplicateItem"));
      return;
    }
    setError(null);
    const item = catalogItems.find((i) => i.id === itemId);
    const itemCategoryIds = item?.categoryIds?.length
      ? item.categoryIds
      : item?.categoryId
        ? [item.categoryId]
        : [];
    const categoryAccount = departmentAccounts.find(
      (account) =>
        account.itemCategoryId &&
        itemCategoryIds.includes(account.itemCategoryId),
    );
    // Auto-fill the reference VND price from the item specs (only when
    // the line has no manual unit price yet and the PR currency is VND),
    // then recompute the line amount so the total updates on item pick.
    const refPrice = item && currency === "VND" ? referenceUnitPrice(item) : "";
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== index) return l;
        const nextUnitPrice = l.unitPrice || refPrice;
        return {
          ...l,
          itemMasterId: itemId,
          budgetAccountId: categoryAccount?.id ?? l.budgetAccountId,
          unitPrice: nextUnitPrice,
          amount: computeLineAmount(l.quantity, nextUnitPrice),
          description: item ? `${item.itemCode} — ${item.name}` : l.description,
        };
      }),
    );
  }

  // Delivery is handled on the item lines themselves: the header
  // checkbox flags the PR as requiring delivery at specified points
  // and each line carries its per-point allocations. No separate
  // delivery-fee lines are generated — fees are recorded later, at
  // quotation time, on those allocations.
  const displayLines = useMemo(
    () =>
      lines
        .filter((l) => l.lineType !== "delivery")
        .map((l, i) => ({ ...l, lineNumber: i + 1 })),
    [lines],
  );

  // Approval-flow preview: once a department is picked, resolve the
  // workflow the backend will match at submit time (same context:
  // documentType + org unit + converted total amount) and show its steps.
  const approvalPreviewAmount = useMemo(() => {
    const total = displayLines.reduce(
      (sum, l) => sum + (Number(l.amount) || 0),
      0,
    );
    return exchangeRate === null ? 0 : total * exchangeRate;
  }, [displayLines, exchangeRate]);

  const approvalPreviewCostCenterId = useMemo(() => {
    const first = displayLines.find((l) => l.budgetAccountId);
    return first
      ? (accounts.find((a) => a.id === first.budgetAccountId)?.costCenterId ??
          null)
      : null;
  }, [displayLines, accounts]);

  useEffect(() => {
    if (!session?.token || !orgUnitId) {
      setApprovalPreview(null);
      return;
    }
    let cancelled = false;
    setApprovalPreviewLoading(true);
    const timer = setTimeout(() => {
      void matchApprovalWorkflow({
        documentType: "purchase_requisition",
        amount: approvalPreviewAmount.toFixed(2),
        orgUnitId,
        costCenterId: approvalPreviewCostCenterId || undefined,
      })
        .then((matched) => {
          if (!cancelled) setApprovalPreview(matched);
        })
        .catch(() => {
          if (!cancelled) setApprovalPreview(null);
        })
        .finally(() => {
          if (!cancelled) setApprovalPreviewLoading(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    session?.token,
    orgUnitId,
    approvalPreviewAmount,
    approvalPreviewCostCenterId,
    matchApprovalWorkflow,
  ]);

  const budgetSummary = useMemo(() => {
    const grouped = new Map<string, number>();
    for (const line of displayLines) {
      if (!line.budgetAccountId) continue;
      if (!line.itemMasterId && line.lineType !== "delivery") continue;
      grouped.set(
        line.budgetAccountId,
        (grouped.get(line.budgetAccountId) ?? 0) + (Number(line.amount) || 0),
      );
    }
    return [...grouped].map(([accountId, amount]) => {
      const account = accounts.find((row) => row.id === accountId);
      const budget = budgetRows.find(
        (row) => row.budgetAccountId === accountId,
      );
      const requested = exchangeRate === null ? null : amount * exchangeRate;
      const available = budget
        ? Number(budget.availability.availableAmount)
        : null;
      return {
        accountId,
        label: account?.label ?? accountId,
        requested,
        available,
        remaining:
          requested !== null && available !== null
            ? available - requested
            : null,
      };
    });
  }, [displayLines, accounts, budgetRows, exchangeRate]);

  async function onSubmit(): Promise<void> {
    if (!session?.token || !fiscalPeriodId) return;
    if (!orgUnitId) {
      setError(t("pr.error.departmentRequired"));
      return;
    }
    if (!requesterId) {
      setError(t("pr.error.requesterRequired"));
      return;
    }
    if (quotationCurrencies.length === 0) {
      setError(t("pr.error.currencyRequired"));
      return;
    }
    if (requireDeliveryPoint && requisitionType === "goods") {
      for (const l of lines) {
        if (l.lineType === "delivery") continue;
        if (
          !l.allocations.length ||
          l.allocations.some(
            (a) => !a.deliveryLocationId || !(Number(a.quantity) > 0),
          )
        ) {
          setError(t("pr.error.deliveryAllocationsRequired"));
          notification.error({
            message: t("pr.error.deliveryAllocationsRequired"),
            duration: 6,
          });
          return;
        }
        const allocated = l.allocations.reduce(
          (sum, a) => sum + (Number(a.quantity) || 0),
          0,
        );
        if (allocated !== (Number(l.quantity) || 0)) {
          setError(t("pr.error.deliveryAllocationMismatch"));
          notification.error({
            message: t("pr.error.deliveryAllocationMismatch"),
            description: t("pr.field.deliveryPoint"),
            duration: 6,
          });
          return;
        }
      }
    }
    if (
      expiresAt &&
      lines.some((line) => line.neededByDate && expiresAt < line.neededByDate)
    ) {
      setError(t("pr.error.expiryBeforeNeeded"));
      return;
    }
    if (lines.some((l) => l.lineType !== "delivery" && !l.neededByDate)) {
      setError(t("pr.error.neededByRequired"));
      notification.error({
        message: t("pr.error.neededByRequired"),
        duration: 6,
      });
      return;
    }
    const pickedItemIds = lines.map((l) => l.itemMasterId).filter(Boolean);
    if (new Set(pickedItemIds).size !== pickedItemIds.length) {
      setError(t("pr.error.duplicateItem"));
      return;
    }
    // The delivery-charge line is exempt: the delivery fee often
    // cannot be priced yet at PR creation, so it may carry no unit
    // price / zero amount without triggering the budget warning.
    if (
      lines.some(
        (l) =>
          l.lineType !== "delivery" &&
          (!l.budgetAccountId || !l.unitPrice || !(Number(l.amount) > 0)),
      )
    ) {
      setError(t("pr.error.lineBudgetRequired"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let pr = await createPurchaseRequisition({
        fiscalPeriodId,
        requisitionType,
        currency,
        orgUnitId,
        requestedByUserId: requesterId || undefined,
        quotationCurrencies,
        requireDelivery: requireDeliveryPoint && requisitionType === "goods",
        neededByDate: lines
          .map((line) => line.neededByDate)
          .filter(Boolean)
          .sort()[0],
        expiresAt: expiresAt || undefined,
        title: title.trim() || undefined,
        lines: displayLines.map((l) => ({
          lineNumber: l.lineNumber,
          lineType: l.lineType,
          deliveryLocationId:
            l.lineType === "delivery" ? l.deliveryLocationId : undefined,
          budgetAccountId: l.budgetAccountId,
          // Send numbers as numbers (not numeric strings): the
          // backend accepts both, but arithmetic/validation on the
          // wire must not depend on string formatting.
          amount:
            Number(l.lineType === "delivery" ? l.amount || "0" : l.amount) || 0,
          quantity: l.quantity ? Number(l.quantity) : undefined,
          unitPrice: l.unitPrice ? Number(l.unitPrice) : undefined,
          description: l.description.trim() || undefined,
          itemMasterId: l.itemMasterId || undefined,
          neededByDate: l.neededByDate || undefined,
          deliveryAllocations:
            requireDeliveryPoint &&
            requisitionType === "goods" &&
            l.lineType !== "delivery" &&
            l.allocations.length
              ? l.allocations.map((a) => ({
                  deliveryLocationId: a.deliveryLocationId,
                  quantity: Number(a.quantity) || 0,
                  deliveryFeeAmount: Number(a.deliveryFee) || 0,
                }))
              : undefined,
        })),
      });
      if (alsoSubmit) {
        pr = await submitPurchaseRequisition(pr.id);
        message.success(t("common.submittedSuccess"));
      } else {
        message.success(t("common.createdSuccess"));
      }
      void navigate(`/buyer/purchase-requisitions/${pr.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  const activeCatalog = useMemo(
    () => catalogItems.filter((i) => i.status === "active"),
    [catalogItems],
  );

  const linesTotalQty = useMemo(
    () => lines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0),
    [lines],
  );
  const linesTotalAmount = useMemo(
    () => displayLines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0),
    [displayLines],
  );

  const itemSummary = useMemo(() => {
    const grouped = new Map<
      string,
      { item: ItemMaster; totalQty: number; totalAmount: number }
    >();
    for (const line of lines) {
      if (!line.itemMasterId) continue;
      const item = catalogItems.find((row) => row.id === line.itemMasterId);
      if (!item) continue;
      const current = grouped.get(item.id) ?? {
        item,
        totalQty: 0,
        totalAmount: 0,
      };
      current.totalQty += Number(line.quantity) || 0;
      current.totalAmount += Number(line.amount) || 0;
      grouped.set(item.id, current);
    }
    return [...grouped.values()];
  }, [lines, catalogItems]);

  const lineColumns: TableColumnsType<LineDraft> = useMemo(
    () => [
      { title: "#", dataIndex: "lineNumber", width: 56 },
      {
        title: t("pr.col.item"),
        key: "item",
        width: 220,
        render: (_, line, index) =>
          line.lineType === "delivery" ? (
            <Tag color="processing">{t("pr.field.deliveryCharge")}</Tag>
          ) : (
            <Select
              loading={optionsLoading}
              aria-label={`${t("pr.col.item")} #${line.lineNumber}`}
              value={line.itemMasterId || undefined}
              onChange={(v) => onItemPick(index, v ?? "")}
              allowClear
              placeholder={t("pr.field.optional")}
              options={[
                { value: "", label: "—" },
                ...activeCatalog.map((i) => ({
                  value: i.id,
                  label: `${i.itemCode} — ${i.name}`,
                  disabled: lines.some(
                    (l, li) => li !== index && l.itemMasterId === i.id,
                  ),
                })),
              ]}
              style={{ width: "100%" }}
            />
          ),
      },
      {
        title: t("itemsCatalog.category"),
        key: "categories",
        width: 200,
        render: (_, line) => {
          const item = activeCatalog.find(
            (row) => row.id === line.itemMasterId,
          );
          const ids = item?.categoryIds?.length
            ? item.categoryIds
            : item?.categoryId
              ? [item.categoryId]
              : [];
          return (
            ids
              .map(
                (id) => categories.find((category) => category.id === id)?.name,
              )
              .filter(Boolean)
              .join(", ") || "—"
          );
        },
      },
      {
        title: t("pr.col.qty"),
        key: "quantity",
        width: 120,
        render: (_, line, index) => (
          <InputNumber
            min={1}
            precision={0}
            step={1}
            disabled={line.lineType === "delivery"}
            value={Number(line.quantity) || undefined}
            onChange={(value) =>
              setLines((current) =>
                current.map((row, rowIndex) =>
                  rowIndex === index
                    ? {
                        ...row,
                        quantity: value?.toString() ?? "",
                        amount: computeLineAmount(
                          value?.toString() ?? "",
                          row.unitPrice,
                        ),
                      }
                    : row,
                ),
              )
            }
            aria-label={`${t("pr.col.qty")} #${line.lineNumber}`}
            style={{ width: "100%" }}
          />
        ),
      },
      {
        title: t("nav.uom"),
        key: "uom",
        width: 110,
        render: (_, line) => {
          const item = activeCatalog.find(
            (row) => row.id === line.itemMasterId,
          );
          return item?.defaultUomCode ?? "—";
        },
      },
      {
        title: t("pr.field.deliveryPoint"),
        key: "deliveryAllocations",
        width: 320,
        render: (_, line, index) => {
          if (
            line.lineType === "delivery" ||
            !requireDeliveryPoint ||
            requisitionType !== "goods"
          )
            return "—";
          const allocatedQty = line.allocations.reduce(
            (sum, a) => sum + (Number(a.quantity) || 0),
            0,
          );
          const complete =
            line.allocations.length > 0 &&
            line.allocations.every((a) => a.deliveryLocationId) &&
            allocatedQty === (Number(line.quantity) || 0);
          return (
            <Flex vertical gap={4}>
              {line.allocations.map((alloc, allocIndex) => (
                <Flex key={allocIndex} gap={4} align="center">
                  <Select
                    showSearch
                    optionFilterProp="label"
                    style={{ flex: 1, minWidth: 120 }}
                    value={alloc.deliveryLocationId || undefined}
                    placeholder={t(
                      "pr.field.deliveryAtSpecifiedPointPlaceholder",
                    )}
                    onChange={(v) =>
                      updateAllocation(index, allocIndex, {
                        deliveryLocationId: v ?? "",
                      })
                    }
                    options={deliveryLocations.map((l) => ({
                      value: l.id,
                      label: [l.code, l.name].filter(Boolean).join(" · "),
                      disabled: line.allocations.some(
                        (a, ai) =>
                          ai !== allocIndex && a.deliveryLocationId === l.id,
                      ),
                    }))}
                  />
                  <InputNumber
                    min={1}
                    precision={0}
                    step={1}
                    max={Math.max(
                      1,
                      (Number(line.quantity) || 0) -
                        (allocatedQty - (Number(alloc.quantity) || 0)),
                    )}
                    style={{ width: 76 }}
                    value={Number(alloc.quantity) || undefined}
                    onChange={(v) =>
                      updateAllocation(index, allocIndex, {
                        quantity: v?.toString() ?? "",
                      })
                    }
                    aria-label={`${t("pr.field.deliveryPoint")} #${line.lineNumber}`}
                  />

                  <Button
                    type="text"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    disabled={line.allocations.length <= 1}
                    onClick={() => removeAllocation(index, allocIndex)}
                  />
                </Flex>
              ))}
              <Button
                type="dashed"
                size="small"
                icon={<PlusOutlined />}
                style={{ alignSelf: "flex-start" }}
                disabled={allocatedQty >= (Number(line.quantity) || 0)}
                onClick={() => addAllocation(index)}
              >
                {t("pr.field.addDeliveryPoint")}
              </Button>
              {line.allocations.length > 0 && !complete ? (
                <Typography.Text type="danger" style={{ fontSize: 11 }}>
                  {t("pr.error.deliveryAllocationMismatch")}
                </Typography.Text>
              ) : null}
            </Flex>
          );
        },
      },
      {
        title: t("sourcingDetail.col.unitPrice"),
        key: "unitPrice",
        width: 140,
        render: (_, line, index) => (
          <InputNumber
            min={0}
            precision={2}
            step={0.01}
            formatter={(value) =>
              value === null || value === undefined
                ? ""
                : new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
                    maximumFractionDigits: 2,
                  }).format(Number(value))
            }
            parser={(value) => {
              const cleaned =
                locale === "vi"
                  ? String(value ?? "")
                      .replace(/\./g, "")
                      .replace(",", ".")
                  : String(value ?? "").replace(/,/g, "");
              const parsed = parseFloat(cleaned);
              return Number.isFinite(parsed) ? parsed : 0;
            }}
            value={Number(line.unitPrice) || undefined}
            onChange={(value) =>
              setLines((current) =>
                current.map((row, rowIndex) =>
                  rowIndex === index
                    ? {
                        ...row,
                        unitPrice: value?.toString() ?? "",
                        amount: computeLineAmount(
                          row.quantity,
                          value?.toString() ?? "",
                        ),
                      }
                    : row,
                ),
              )
            }
            aria-label={`${t("sourcingDetail.col.unitPrice")} #${line.lineNumber}`}
            style={{ width: "100%" }}
          />
        ),
      },
      {
        title: t("pr.col.budget"),
        key: "budget",
        width: 220,
        render: (_, line, index) => (
          <Space direction="vertical" size={4} style={{ width: "100%" }}>
            <Select
              loading={accountsLoading}
              disabled={line.lineType === "delivery"}
              aria-label={`${t("pr.col.budget")} #${line.lineNumber}`}
              value={line.budgetAccountId || undefined}
              onChange={(v) =>
                setLines((prev) =>
                  prev.map((r, i) =>
                    i === index ? { ...r, budgetAccountId: v } : r,
                  ),
                )
              }
              options={departmentAccounts.map((a) => ({
                value: a.id,
                label: a.label,
              }))}
              style={{ width: "100%" }}
            />
          </Space>
        ),
      },
      {
        title: t("pr.col.amount"),
        key: "amount",
        width: 160,
        align: "right",
        render: (_, line) =>
          line.amount ? (
            <Typography.Text strong>
              {formatMoney(line.amount, currency, locale)}
            </Typography.Text>
          ) : (
            "—"
          ),
      },
      {
        title: `${t("sourcingDetail.col.neededBy")} *`,
        key: "neededByDate",
        width: 160,
        render: (_, line, index) => (
          <DatePicker
            format="YYYY-MM-DD"
            style={{ width: "100%" }}
            disabled={line.lineType === "delivery"}
            aria-label={`${t("sourcingDetail.col.neededBy")} #${line.lineNumber}`}
            value={line.neededByDate ? dayjs(line.neededByDate) : null}
            onChange={(value) =>
              setLines((prev) =>
                prev.map((row, i) =>
                  i === index
                    ? {
                        ...row,
                        neededByDate: value?.format("YYYY-MM-DD") ?? "",
                      }
                    : row,
                ),
              )
            }
          />
        ),
      },
      {
        title: t("sourcingDetail.col.description"),
        key: "description",
        width: 360,
        render: (_, line, index) => (
          <Input
            disabled={line.lineType === "delivery"}
            aria-label={`${t("sourcingDetail.col.description")} #${line.lineNumber}`}
            value={line.description}
            onChange={(e) =>
              setLines((prev) =>
                prev.map((r, i) =>
                  i === index ? { ...r, description: e.target.value } : r,
                ),
              )
            }
          />
        ),
      },
      {
        title: "",
        key: "actions",
        width: 80,
        render: (_, line, index) =>
          lines.length > 1 && line.lineType !== "delivery" ? (
            <Button
              type="text"
              danger
              size="small"
              onClick={() => removeLine(index)}
            >
              {t("pr.removeLine")}
            </Button>
          ) : null,
      },
    ],
    [
      accounts,
      activeCatalog,
      categories,
      lines,
      optionsLoading,
      accountsLoading,
      t,
      locale,
      deliveryLocations,
      requireDeliveryPoint,
      requisitionType,
    ],
  );

  return (
    <FormWorkspace
      kicker={t("kicker.buyer")}
      title={t("pr.newTitle")}
      description={t("pr.newDesc")}
      actions={
        <Link to="/buyer/master/items">
          <Button>{t("pr.catalog")}</Button>
        </Link>
      }
      alert={error ? <ErrorState message={error} /> : null}
    >
      <Form layout="vertical" onFinish={() => void onSubmit()}>
        <FormSection title={t("pr.header")}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: 16,
            }}
          >
            <Form.Item label={t("pr.field.fiscalPeriod")} required>
              <Select
                value={fiscalPeriodId || undefined}
                loading={periods.length === 0}
                onChange={setFiscalPeriodId}
                options={periods.map((p) => ({
                  value: p.id,
                  label: `${p.granularity === "quarter" ? `Q${p.periodIndex}` : `${t("pr.field.period")} ${p.periodIndex}`} (${p.startsOn} → ${p.endsOn})`,
                }))}
              />
            </Form.Item>
            <Form.Item label={t("pr.field.department")} required>
              <Select
                showSearch
                optionFilterProp="label"
                loading={orgLoading}
                value={orgUnitId || undefined}
                onChange={setOrgUnitId}
                options={orgUnits.map((unit) => ({
                  value: unit.id,
                  label: `${unit.code} · ${unit.name}`,
                }))}
                placeholder={
                  orgLoading
                    ? t("common.loading")
                    : t("pr.field.departmentPlaceholder")
                }
              />
            </Form.Item>
            <Form.Item label={t("pr.field.requisitionType")} required>
              <Select
                value={requisitionType}
                onChange={(v) => {
                  setRequisitionType(v);
                  if (v !== "goods") {
                    setRequireDeliveryPoint(false);
                    setLines((prev) =>
                      prev
                        .filter((l) => l.lineType !== "delivery")
                        .map((l, i) => ({
                          ...l,
                          allocations: [],
                          lineNumber: i + 1,
                        })),
                    );
                  }
                }}
                options={[
                  { value: "goods", label: t("pr.type.goods") },
                  { value: "service", label: t("pr.type.service") },
                  { value: "mixed", label: t("pr.type.mixed") },
                ]}
              />
            </Form.Item>
            <Form.Item label={t("pr.field.requester")} required>
              <Select
                showSearch
                optionFilterProp="label"
                loading={membersLoading}
                disabled={!orgUnitId}
                value={requesterId || undefined}
                onChange={setRequesterId}
                placeholder={
                  !orgUnitId
                    ? t("pr.field.requesterPlaceholderDept")
                    : membersLoading
                      ? t("common.loading")
                      : deptMembers.length === 0
                        ? t("pr.field.requesterNoMembers")
                        : t("pr.field.requesterPlaceholder")
                }
                options={deptMembers.map((p) => ({
                  value: p.userId,
                  label: `${p.fullName} · ${p.email}`,
                }))}
              />
            </Form.Item>
            <Form.Item label={t("pr.field.createdDate")}>
              <DatePicker
                disabled
                value={dayjs()}
                format="YYYY-MM-DD"
                style={{ width: "100%" }}
              />
            </Form.Item>
            <Form.Item label={t("pr.field.neededBy")}>
              <DatePicker
                format="YYYY-MM-DD"
                value={
                  lines.find((line) => line.neededByDate)?.neededByDate
                    ? dayjs(
                        lines.find((line) => line.neededByDate)!.neededByDate,
                      )
                    : null
                }
                onChange={(value) =>
                  setLines((current) =>
                    current.map((line) => ({
                      ...line,
                      neededByDate: value?.format("YYYY-MM-DD") ?? "",
                    })),
                  )
                }
                style={{ width: "100%" }}
              />
            </Form.Item>
            <Form.Item label={t("pr.field.expiresAt")}>
              <DatePicker
                format="YYYY-MM-DD"
                value={expiresAt ? dayjs(expiresAt) : null}
                onChange={(value) =>
                  setExpiresAt(value?.format("YYYY-MM-DD") ?? "")
                }
                style={{ width: "100%" }}
              />
            </Form.Item>
            <Form.Item label={t("pr.field.title")}>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("pr.field.optional")}
              />
            </Form.Item>
            <Form.Item label={t("pr.field.currency")} required>
              <Select
                showSearch
                mode="multiple"
                optionFilterProp="label"
                maxTagCount="responsive"
                value={quotationCurrencies}
                onChange={setQuotationCurrencies}
                options={currencies.map((row) => ({
                  value: row.code,
                  label: `${row.code} · ${row.name}`,
                }))}
              />
            </Form.Item>
          </div>
          {requisitionType === "goods" ? (
            <div
              style={{
                marginTop: 16,
                padding: 12,
                border: "1px solid var(--color-border)",
                borderRadius: 6,
              }}
            >
              <Typography.Text strong>
                {t("pr.field.deliveryPoint")}
              </Typography.Text>
              <div style={{ marginTop: 8 }}>
                <Checkbox
                  checked={requireDeliveryPoint}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setRequireDeliveryPoint(checked);
                    if (checked) {
                      // Seed one allocation per goods line (full quantity,
                      // point to be picked); each allocation carries its
                      // own delivery fee and generates a fee line below.
                      setLines((prev) =>
                        prev.map((l) =>
                          l.lineType !== "delivery" &&
                          l.allocations.length === 0
                            ? {
                                ...l,
                                allocations: [
                                  {
                                    deliveryLocationId: "",
                                    quantity: l.quantity || "1",
                                    deliveryFee: "",
                                  },
                                ],
                              }
                            : l,
                        ),
                      );
                    } else {
                      setLines((prev) =>
                        prev
                          .filter((l) => l.lineType !== "delivery")
                          .map((l, i) => ({
                            ...l,
                            allocations: [],
                            lineNumber: i + 1,
                          })),
                      );
                    }
                  }}
                >
                  {t("pr.field.deliveryAtSpecifiedPoint")}
                </Checkbox>
              </div>
            </div>
          ) : null}
          {orgUnitId ? (
            <div
              style={{
                marginTop: 16,
                padding: 12,
                border: "1px solid var(--color-border)",
                borderRadius: 6,
              }}
            >
              <Flex
                justify="space-between"
                align="center"
                gap="small"
                wrap="wrap"
              >
                <span
                  role="button"
                  tabIndex={0}
                  style={{
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                  onClick={() => setApprovalPreviewCollapsed((v) => !v)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setApprovalPreviewCollapsed((v) => !v);
                    }
                  }}
                >
                  {approvalPreviewCollapsed ? (
                    <RightOutlined style={{ fontSize: 10 }} />
                  ) : (
                    <DownOutlined style={{ fontSize: 10 }} />
                  )}
                  <Typography.Text strong>
                    {t("approvals.previewTitle")}
                  </Typography.Text>
                </span>
                <Space size="small">
                  {approvalPreviewLoading ? (
                    <Typography.Text type="secondary">
                      {t("common.loading")}
                    </Typography.Text>
                  ) : null}
                  <Link to="/buyer/master/approvals">
                    {t("workflows.editTitle")}
                  </Link>
                </Space>
              </Flex>
              {!approvalPreviewCollapsed && approvalPreview ? (
                <>
                  <Flex
                    gap="small"
                    align="center"
                    wrap="wrap"
                    style={{ marginTop: 8 }}
                  >
                    <Typography.Text strong>
                      {approvalPreview.name}
                    </Typography.Text>
                    {approvalPreview.minAmount || approvalPreview.maxAmount ? (
                      <Typography.Text type="secondary">
                        {/* {approvalPreview.minAmount
                          ? `${t('workflows.minAmount')}: ${formatMoney(approvalPreview.minAmount, baseCurrency, locale)}`
                          : ''} */}
                        {/* {approvalPreview.minAmount && approvalPreview.maxAmount ? ' · ' : ''} */}
                        {/* {approvalPreview.maxAmount
                          ? `${t('workflows.maxAmount')}: ${formatMoney(approvalPreview.maxAmount, baseCurrency, locale)}`
                          : ''} */}
                      </Typography.Text>
                    ) : null}
                  </Flex>
                  <div style={{ marginTop: 8 }}>
                    <ApprovalStepsTree
                      levels={[
                        ...new Set(
                          approvalPreview.steps.map((step) => step.stepIndex),
                        ),
                      ]
                        .sort((a, b) => a - b)
                        .map((stepIndex) => ({
                          level: stepIndex,
                          approvers: approvalPreview.steps
                            .filter((step) => step.stepIndex === stepIndex)
                            .map((step, i) => {
                              const approver = step.approverUserId
                                ? profiles.find(
                                    (row) => row.userId === step.approverUserId,
                                  )
                                : undefined;
                              return {
                                key: `${stepIndex}-${step.approverUserId ?? step.approverRole}-${i}`,
                                label: approver
                                  ? approver.fullName
                                  : step.approverRole,
                                sublabel: approver ? approver.email : null,
                              };
                            }),
                        }))}
                    />
                  </div>
                </>
              ) : !approvalPreviewCollapsed && !approvalPreviewLoading ? (
                <Typography.Text
                  type="secondary"
                  style={{ display: "block", marginTop: 8 }}
                >
                  {t("workflows.noMatch")}
                </Typography.Text>
              ) : null}
            </div>
          ) : null}
          {quotationCurrencies.length > 0 ? (
            <Collapse
              style={{ marginTop: 12 }}
              defaultActiveKey={["rates"]}
              items={[
                {
                  key: "rates",
                  label: t("pr.field.exchangeRateTable"),
                  children: (
                    <EnterpriseTable
                      rowKey="currency"
                      pagination={false}
                      size="small"
                      dataSource={rateRows}
                      columns={[
                        {
                          title: t("pr.field.currency"),
                          dataIndex: "currency",
                          key: "currency",
                          width: 280,
                        },
                        {
                          title: t("pr.field.exchangeRate"),
                          key: "rate",
                          align: "right",
                          render: (_, row) =>
                            row.rate === null
                              ? t("pr.field.noExchangeRate")
                              : `1 ${row.currency} = ${formatMoney(row.rate, baseCurrency, locale)}`,
                        },
                        {
                          title: t("pr.field.exchangeRateDate"),
                          dataIndex: "rateDate",
                          key: "rateDate",
                          width: 140,
                          render: (v: string | null) => v ?? "—",
                        },
                        {
                          title: t("pr.field.exchangeRateSource"),
                          dataIndex: "source",
                          key: "source",
                          width: 160,
                          render: (v: string | null) => v ?? "—",
                        },
                      ]}
                    />
                  ),
                },
              ]}
            />
          ) : null}
          <div
            style={{
              marginTop: 12,
              padding: 12,
              background: "#fafafa",
              borderRadius: 6,
            }}
          >
            <Typography.Text strong>
              {t("pr.budgetCheck.title")}
            </Typography.Text>
            {budgetSummary.length === 0 ? (
              <Typography.Paragraph
                type="secondary"
                style={{ margin: "6px 0 0" }}
              >
                {t("pr.budgetCheck.pickItem")}
              </Typography.Paragraph>
            ) : (
              budgetSummary.map((row) => (
                <Typography.Paragraph
                  key={row.accountId}
                  type={
                    row.remaining !== null && row.remaining < 0
                      ? "danger"
                      : "secondary"
                  }
                  style={{ margin: "6px 0 0" }}
                >
                  {row.label}:{" "}
                  {row.available === null
                    ? t("pr.budgetCheck.noData")
                    : `${t("pr.budgetCheck.remaining")} ${formatMoney(row.available, baseCurrency, locale)}`}
                  {row.requested === null
                    ? ` · ${t("pr.field.noExchangeRate")} ${currency} → ${baseCurrency}`
                    : ` · ${t("pr.budgetCheck.requested")} ${formatMoney(row.requested, baseCurrency, locale)} · ${t("pr.budgetCheck.afterRequest")} ${formatMoney(Math.max(row.remaining ?? 0, 0), baseCurrency, locale)}`}
                </Typography.Paragraph>
              ))
            )}
          </div>
        </FormSection>

        <FormSection title={t("pr.lines")}>
          <Button
            style={{ marginBottom: 12 }}
            icon={<PlusOutlined />}
            onClick={addLine}
          >
            {t("pr.addLine")}
          </Button>
          <EnterpriseTable<LineDraft>
            rowKey="lineNumber"
            pagination={false}
            columns={lineColumns}
            dataSource={displayLines}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} colSpan={3} align="right">
                  <Typography.Text strong>{t("common.total")}</Typography.Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1} align="right">
                  <Typography.Text strong>{linesTotalQty}</Typography.Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={2} />
                <Table.Summary.Cell index={3} />
                <Table.Summary.Cell index={4} />
                <Table.Summary.Cell index={5} align="right">
                  <Typography.Text strong>
                    {formatMoney(linesTotalAmount.toFixed(2), currency, locale)}
                  </Typography.Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={6} />
                <Table.Summary.Cell index={7} />
                <Table.Summary.Cell index={8} />
              </Table.Summary.Row>
            )}
          />
          {itemSummary.length > 0 ? (
            <div style={{ marginTop: 16 }}>
              <Typography.Text strong>{t("pr.linesSummary")}</Typography.Text>
              <Table
                rowKey={(row) => row.item.id}
                size="small"
                pagination={false}
                dataSource={itemSummary}
                columns={[
                  {
                    title: t("pr.col.item"),
                    key: "item",
                    render: (_, row) =>
                      `${row.item.itemCode} — ${row.item.name}`,
                  },
                  {
                    title: t("pr.col.qty"),
                    key: "totalQty",
                    width: 160,
                    align: "right",
                    render: (_, row) =>
                      `${row.totalQty}${row.item.defaultUomCode ? ` ${row.item.defaultUomCode}` : ""}`,
                  },
                  {
                    title: t("pr.col.amount"),
                    key: "totalAmount",
                    width: 200,
                    align: "right",
                    render: (_, row) => (
                      <Typography.Text strong>
                        {formatMoney(
                          row.totalAmount.toFixed(2),
                          currency,
                          locale,
                        )}
                      </Typography.Text>
                    ),
                  },
                ]}
              />
            </div>
          ) : null}
        </FormSection>

        <div className="ws-form__actions">
          <Space wrap>
            <Link to="/buyer/purchase-requisitions">
              <Button>{t("common.cancel")}</Button>
            </Link>
            <Checkbox
              checked={alsoSubmit}
              onChange={(e) => setAlsoSubmit(e.target.checked)}
            >
              {t("pr.submitAfter")}
            </Checkbox>
          </Space>
          <Button
            type="primary"
            htmlType="submit"
            loading={busy}
            disabled={periods.length === 0}
          >
            {t("pr.create")}
          </Button>
        </div>
      </Form>
    </FormWorkspace>
  );
}
