import {
  useBuyerSuppliersApi,
  type BuyerSupplierLink,
  type MergedBuyerSupplierRow,
} from "../../api/buyer-suppliers";
import {
  useBuyerSupplierDirectoryApi,
  type BuyerSupplierDirectoryEntry,
} from "../../api/buyer-supplier-directory";
import { useItemCategoriesApi } from "../../api/item-categories";
import { useCallback, useEffect, useState } from "react";
import {
  App as AntApp,
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Typography,
} from "antd";
import {
  ArrowLeftOutlined,
  CheckOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  KeyOutlined,
  LinkOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import type { TableColumnsType } from "antd";
import { useNavigate, useParams } from "react-router-dom";
import { useI18n } from "../../i18n/LocaleProvider";
import type { ItemCategory } from "../../types/item";
import { formatDate } from "../../utils/format";
import { KeywordSearchPanel } from "../ui/CollapsibleSearchPanel";
import { TableToolbar } from "../ui/TableToolbar";
import { StatusTag } from "../layout/StatusTag";
import { confirmDialog } from "../ui/ConfirmDialog";
import { EnterpriseTable } from "../ui/EnterpriseTable";
import { ErrorState } from "../ui/ErrorState";
import { PageHeader } from "../ui/PageHeader";
import { useToken, IconActionButton, SectionTitle } from "./shared";

type SupplierTableRow = MergedBuyerSupplierRow;

export function MasterDataSuppliersPanel() {
  const {
    listMergedBuyerSuppliers,
    getMergedBuyerSupplier,
    inviteBuyerSupplier,
    updateBuyerSupplierCategories,
    updateBuyerSupplierStatus,
  } = useBuyerSuppliersApi();
  const {
    createBuyerSupplierDirectoryEntry,
    updateBuyerSupplierDirectoryEntry,
    deleteBuyerSupplierDirectoryEntry,
    approveBuyerSupplierDirectoryEntry,
    reissueInitialSupplierPassword,
  } = useBuyerSupplierDirectoryApi();
  const { listItemCategories } = useItemCategoriesApi();

  const token = useToken();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const { id: detailId } = useParams();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<SupplierTableRow[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [viewing, setViewing] = useState<SupplierTableRow | null>(null);
  const [categories, setCategories] = useState<ItemCategory[]>([]);
  const [search, setSearch] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [drawer, setDrawer] = useState<
    "create" | "invite" | "edit" | "editDirectory" | null
  >(null);
  const [editing, setEditing] = useState<BuyerSupplierLink | null>(null);
  const [editingDirectory, setEditingDirectory] =
    useState<BuyerSupplierDirectoryEntry | null>(null);
  const [form] = Form.useForm<{
    supplierTenantId?: string;
    supplierTaxId?: string;
    categories?: string[];
    legalName?: string;
    legalAddress?: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
    bankName?: string;
    bankAccountNumber?: string;
    bankAccountName?: string;
  }>();

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listMergedBuyerSuppliers({
        page,
        limit: pageSize,
        search: search.trim() || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
      if (res.data.length === 0 && res.meta.total > 0 && page > 1)
        setPage(page - 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [token, page, pageSize, search, listMergedBuyerSuppliers]);

  useEffect(() => {
    void load();
  }, [load]);

  function applySearch() {
    setSearch(searchDraft.trim());
    setPage(1);
  }

  function resetSearch() {
    setSearchDraft("");
    setSearch("");
    setPage(1);
  }

  // Detail view fetches its row by id (it may not be on the current page).
  useEffect(() => {
    if (!detailId) {
      setViewing(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void getMergedBuyerSupplier(detailId)
      .then((row) => {
        if (!cancelled) setViewing(row);
      })
      .catch(() => {
        if (!cancelled) setViewing(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [detailId, getMergedBuyerSupplier]);

  useEffect(() => {
    if (!token) return;
    void listItemCategories()
      .then(setCategories)
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "Failed to load categories",
        ),
      );
  }, [token, listItemCategories]);

  function showInitialCredentials(credentials: {
    supplierEmail: string;
    initialPassword: string;
  }): void {
    Modal.success({
      title: t("suppliers.credentialsTitle"),
      content: (
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <Typography.Text type="secondary">
            {t("suppliers.credentialsWarning")}
          </Typography.Text>
          <Descriptions bordered size="small" column={1}>
            <Descriptions.Item label={t("suppliers.supplierEmail")}>
              <Typography.Text copyable>
                {credentials.supplierEmail}
              </Typography.Text>
            </Descriptions.Item>
            <Descriptions.Item label={t("suppliers.initialPassword")}>
              <Typography.Text copyable>
                {credentials.initialPassword}
              </Typography.Text>
            </Descriptions.Item>
          </Descriptions>
        </Space>
      ),
      okText: "OK",
      width: 520,
      centered: true,
    });
  }

  function approveSupplier(row: BuyerSupplierDirectoryEntry): void {
    confirmDialog({
      title: t("suppliers.approveConfirmTitle"),
      content: t("suppliers.approveConfirmDesc"),
      okText: t("suppliers.approve"),
      cancelText: t("common.cancel"),
      onOk: async () => {
        const credentials = await approveBuyerSupplierDirectoryEntry(row.id);
        showInitialCredentials(credentials);
        await load();
      },
    });
  }

  function reissuePassword(row: SupplierTableRow): void {
    const id = row.rowType === "directory" ? row.id : row.directoryProfileId;
    if (!id) return;
    confirmDialog({
      title: t("suppliers.reissuePasswordTitle"),
      content: t("suppliers.reissuePasswordDesc"),
      okText: t("suppliers.reissuePassword"),
      cancelText: t("common.cancel"),
      onOk: async () => {
        const credentials = await reissueInitialSupplierPassword(id);
        showInitialCredentials(credentials);
        await load();
      },
    });
  }

  function openCreate(): void {
    setEditing(null);
    form.resetFields();
    setDrawer("create");
  }

  function openInvite(): void {
    setEditing(null);
    form.resetFields();
    setDrawer("invite");
  }

  function openEditDirectory(row: SupplierTableRow): void {
    const entry: BuyerSupplierDirectoryEntry = {
      id: row.rowType === "link" ? (row.directoryProfileId ?? row.id) : row.id,
      legalName: row.legalName ?? "",
      taxId: row.taxId ?? "",
      legalAddress: row.legalAddress ?? "",
      contactName: row.contactName ?? "",
      contactEmail: row.contactEmail ?? "",
      contactPhone: row.contactPhone ?? "",
      bankName: row.bankName ?? null,
      bankAccountNumber: row.bankAccountNumber ?? null,
      bankAccountName: row.bankAccountName ?? null,
      categories: row.categories ?? [],
      status: (row.rowType === "link"
        ? (row.directoryStatus ?? row.status)
        : row.status) as BuyerSupplierDirectoryEntry["status"],
      initialPasswordPending: row.initialPasswordPending ?? false,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
    setEditingDirectory(entry);
    form.setFieldsValue({
      legalName: entry.legalName,
      supplierTaxId: entry.taxId,
      legalAddress: entry.legalAddress,
      contactName: entry.contactName,
      contactEmail: entry.contactEmail,
      contactPhone: entry.contactPhone,
      bankName: entry.bankName ?? undefined,
      bankAccountNumber: entry.bankAccountNumber ?? undefined,
      bankAccountName: entry.bankAccountName ?? undefined,
      categories: entry.categories,
    });
    setDrawer("editDirectory");
  }

  function deleteDirectory(row: SupplierTableRow): void {
    const entryId = row.rowType === "link" ? row.directoryProfileId : row.id;
    if (!entryId) return;
    confirmDialog({
      title: t("suppliers.deleteConfirmTitle"),
      content: `${row.legalName || row.taxId || ""} — ${t("suppliers.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await deleteBuyerSupplierDirectoryEntry(entryId);
        message.success(t("suppliers.deletedSuccess"));
        await load();
      },
    });
  }

  function openEdit(row: BuyerSupplierLink): void {
    setEditing(row);
    const selectedCategories = categories
      .filter(
        (category) =>
          row.categories.includes(category.id) ||
          row.categories.includes(category.code) ||
          row.categories.includes(category.name),
      )
      .map((category) => category.id);
    form.setFieldsValue({
      supplierTenantId: row.supplierTenantId,
      supplierTaxId: row.taxId,
      categories: selectedCategories,
    });
    setDrawer("edit");
  }

  function closeDrawer(): void {
    // Only flip `open` here: clearing editing/form mid-animation re-renders
    // the drawer body while it slides and causes visible stutter. Cleanup
    // runs in the Drawer's afterOpenChange once fully closed.
    setDrawer(null);
  }

  async function onSave(): Promise<void> {
    if (!token) return;
    const values = await form.validateFields();
    const selectedCategories = values.categories ?? [];
    const bankValues = [
      values.bankName,
      values.bankAccountNumber,
      values.bankAccountName,
    ];
    if (
      (drawer === "create" || drawer === "editDirectory") &&
      bankValues.some(Boolean) &&
      bankValues.some((value) => !value?.trim())
    ) {
      setError(t("suppliers.completeBankDetails"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (drawer === "create") {
        await createBuyerSupplierDirectoryEntry({
          legalName: values.legalName?.trim() ?? "",
          taxId: values.supplierTaxId?.trim() ?? "",
          legalAddress: values.legalAddress?.trim() ?? "",
          contactName: values.contactName?.trim() ?? "",
          contactEmail: values.contactEmail?.trim() ?? "",
          contactPhone: values.contactPhone?.trim() ?? "",
          bankName: values.bankName?.trim() || undefined,
          bankAccountNumber: values.bankAccountNumber?.trim() || undefined,
          bankAccountName: values.bankAccountName?.trim() || undefined,
          categories: selectedCategories,
        });
      } else if (drawer === "editDirectory" && editingDirectory) {
        await updateBuyerSupplierDirectoryEntry(editingDirectory.id, {
          legalName: values.legalName?.trim(),
          taxId: values.supplierTaxId?.trim(),
          legalAddress: values.legalAddress?.trim(),
          contactName: values.contactName?.trim(),
          contactEmail: values.contactEmail?.trim(),
          contactPhone: values.contactPhone?.trim(),
          bankName: values.bankName?.trim() || undefined,
          bankAccountNumber: values.bankAccountNumber?.trim() || undefined,
          bankAccountName: values.bankAccountName?.trim() || undefined,
          categories: selectedCategories,
        });
      } else if (drawer === "invite") {
        await inviteBuyerSupplier({
          supplierTaxId: values.supplierTaxId?.trim(),
          categories: selectedCategories,
        });
      } else if (editing) {
        await updateBuyerSupplierCategories(editing.id, selectedCategories);
      }
      const wasCreate = drawer === "create" || drawer === "invite";
      closeDrawer();
      message.success(t("common.saved"));
      if (wasCreate && page !== 1) setPage(1);
      else await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(action: "activate" | "suspend"): Promise<void> {
    if (!token || !editing) return;
    setBusy(true);
    setError(null);
    try {
      await updateBuyerSupplierStatus(editing.id, action);
      closeDrawer();
      message.success(t("common.updatedSuccess"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  const columns: TableColumnsType<SupplierTableRow> = [
    {
      title: t("suppliers.col.name"),
      key: "name",
      render: (_, row) => (
        <div>
          <strong>
            {row.legalName ||
              (row.rowType === "link" ? row.supplierTenantName : "") ||
              `#${row.id.slice(0, 8)}`}
          </strong>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {row.rowType === "link"
                ? [row.supplierTenantName, row.supplierTenantSlug]
                    .filter(Boolean)
                    .join(" · ") ||
                  row.taxId ||
                  ""
                : [row.contactName, row.contactEmail, row.contactPhone]
                    .filter(Boolean)
                    .join(" · ")}
            </Typography.Text>
          </div>
        </div>
      ),
    },
    {
      title: t("suppliers.col.tax"),
      dataIndex: "taxId",
      key: "tax",
      render: (tax: string | undefined) => tax || "—",
    },
    {
      title: t("suppliers.legalAddress"),
      key: "address",
      render: (_, row) => row.legalAddress || "—",
    },
    {
      title: t("suppliers.bankDetails"),
      key: "bank",
      render: (_, row) =>
        row.bankName
          ? `${row.bankName} · ${row.bankAccountNumber} · ${row.bankAccountName}`
          : "—",
    },
    {
      title: t("suppliers.col.categories"),
      dataIndex: "categories",
      key: "categories",
      render: (ids: string[]) =>
        ids
          .map(
            (id) =>
              categories.find((category) => category.id === id)?.name ?? id,
          )
          .join(", ") || "—",
    },
    {
      title: t("pr.col.status"),
      dataIndex: "status",
      key: "status",
      render: (status: string) => <StatusTag status={status} />,
    },
    {
      title: t("suppliers.col.updated"),
      dataIndex: "updatedAt",
      key: "updated",
      render: (iso: string) => formatDate(iso, locale),
    },
    {
      title: "",
      key: "actions",
      width: 190,
      render: (_, row) => (
        <Space size="small" wrap>
          <IconActionButton
            size="small"
            icon={<EyeOutlined />}
            label={t("suppliers.viewDetails")}
            onClick={() =>
              navigate(
                `/buyer/master/suppliers/${row.rowType === "link" ? (row.directoryProfileId ?? row.id) : row.id}`,
              )
            }
          />
          {row.rowType === "link" ? (
            <IconActionButton
              size="small"
              icon={<EditOutlined />}
              label={t("suppliers.edit")}
              onClick={() => openEdit(row)}
            />
          ) : (
            <>
              <IconActionButton
                size="small"
                icon={<EditOutlined />}
                label={t("suppliers.edit")}
                onClick={() => openEditDirectory(row)}
              />
              {row.status === "draft" ? (
                <IconActionButton
                  size="small"
                  type="primary"
                  icon={<CheckOutlined />}
                  label={t("suppliers.approve")}
                  onClick={() => approveSupplier(row)}
                />
              ) : null}
              {row.status === "draft" || row.status === "rejected" ? (
                <IconActionButton
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  label={t("suppliers.delete")}
                  onClick={() => deleteDirectory(row)}
                />
              ) : null}
            </>
          )}
          {row.initialPasswordPending ? (
            <IconActionButton
              size="small"
              icon={<KeyOutlined />}
              label={t("suppliers.reissuePassword")}
              onClick={() => reissuePassword(row)}
            />
          ) : null}
        </Space>
      ),
    },
  ];
  const categoryOptions = categories
    .filter(
      (category) =>
        category.status === "active" ||
        editing?.categories.includes(category.id),
    )
    .map((category) => ({
      value: category.id,
      label: `${category.code} · ${category.name}`,
      disabled: category.status !== "active",
    }));

  if (detailId) {
    return viewing ? (
      <div className="ws-list">
        <PageHeader
          kicker={t("kicker.suppliers")}
          title={viewing.legalName || t("suppliers.viewDetails")}
          description={t("suppliers.viewDetails")}
          actions={
            <IconActionButton
              icon={<ArrowLeftOutlined />}
              label={t("common.back")}
              onClick={() => navigate("/buyer/master/suppliers")}
            />
          }
        />
        <Card variant="borderless">
          <Descriptions bordered column={1} size="small">
            <Descriptions.Item label={t("suppliers.col.tax")}>
              {viewing.taxId || "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("suppliers.legalAddress")}>
              {viewing.legalAddress || "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("suppliers.contactName")}>
              {viewing.contactName || "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("suppliers.contactEmail")}>
              {viewing.contactEmail || "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("suppliers.contactPhone")}>
              {viewing.contactPhone || "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("suppliers.bankName")}>
              {viewing.bankName || "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("suppliers.bankAccountNumber")}>
              {viewing.bankAccountNumber || "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("suppliers.bankAccountName")}>
              {viewing.bankAccountName || "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("suppliers.field.categories")}>
              {viewing.categories
                .map(
                  (categoryId) =>
                    categories.find((category) =>
                      [category.id, category.code, category.name].includes(
                        categoryId,
                      ),
                    )?.name ?? categoryId,
                )
                .join(", ") || "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("pr.col.status")}>
              <StatusTag
                status={
                  viewing.rowType === "link"
                    ? (viewing.directoryStatus ?? viewing.status)
                    : viewing.status
                }
              />
            </Descriptions.Item>
            <Descriptions.Item label={t("suppliers.col.updated")}>
              {formatDate(viewing.updatedAt, locale)}
            </Descriptions.Item>
          </Descriptions>
        </Card>
      </div>
    ) : (
      <div className="ws-list">
        <PageHeader
          title={t("suppliers.viewDetails")}
          actions={
            <IconActionButton
              icon={<ArrowLeftOutlined />}
              label={t("common.back")}
              onClick={() => navigate("/buyer/master/suppliers")}
            />
          }
        />
        <Card variant="borderless">
          <Typography.Text type="secondary">
            {loading ? t("common.loading") : t("suppliers.empty")}
          </Typography.Text>
        </Card>
      </div>
    );
  }

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={t("kicker.suppliers")}
        title={t("nav.suppliers")}
        description={t("suppliers.desc")}
        actions={
          <Space>
            <IconActionButton
              type="primary"
              icon={<PlusOutlined />}
              label={t("suppliers.create")}
              onClick={openCreate}
            />
            <IconActionButton
              icon={<LinkOutlined />}
              label={t("suppliers.linkExisting")}
              onClick={openInvite}
            />
          </Space>
        }
      />

      {error && !drawer ? (
        <ErrorState
          message={error}
          onRetry={() => void load()}
          style={{ marginBottom: 16 }}
        />
      ) : null}

      <KeywordSearchPanel
        value={searchDraft}
        onChange={setSearchDraft}
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
        placeholder={t("suppliers.search")}
      />

      <Card variant="borderless">
        <TableToolbar onRefresh={() => void load()} refreshLoading={loading} />
        <EnterpriseTable<SupplierTableRow>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          pagination={{
            current: page,
            pageSize,
            total,
            onChange: (p, s) => {
              setPage(p);
              setPageSize(s);
            },
          }}
          emptyText={t("suppliers.empty")}
        />
      </Card>

      <Drawer
        title={
          drawer === "edit" || drawer === "editDirectory"
            ? t("suppliers.edit")
            : drawer === "invite"
              ? t("suppliers.linkExisting")
              : t("suppliers.create")
        }
        open={drawer !== null}
        onClose={closeDrawer}
        afterOpenChange={(open) => {
          if (!open) {
            setEditing(null);
            setEditingDirectory(null);
            form.resetFields();
          }
        }}
        width={560}
        placement="right"
        extra={
          <Space>
            <Button onClick={closeDrawer}>{t("common.cancel")}</Button>
            <Button type="primary" loading={busy} onClick={() => void onSave()}>
              {drawer === "edit" ||
              drawer === "create" ||
              drawer === "editDirectory"
                ? t("suppliers.save")
                : t("suppliers.invite")}
            </Button>
          </Space>
        }
      >
        {error && drawer ? (
          <ErrorState message={error} style={{ marginBottom: 16 }} />
        ) : null}
        {drawer === "edit" && editing ? (
          <Space
            style={{
              marginBottom: 16,
              justifyContent: "space-between",
              display: "flex",
              flex: 1,
            }}
          >
            <Space direction="vertical" size={4}>
              <Typography.Text strong>{editing.legalName}</Typography.Text>
            </Space>
            <StatusTag status={editing.status} />
          </Space>
        ) : null}
        <Form form={form} layout="vertical" requiredMark>
          {drawer === "create" || drawer === "editDirectory" ? (
            <>
              <Form.Item
                name="legalName"
                label={t("suppliers.legalName")}
                rules={[{ required: true }]}
              >
                <Input
                  maxLength={255}
                  disabled={
                    drawer === "editDirectory" &&
                    editingDirectory?.status === "approved"
                  }
                />
              </Form.Item>
              <Form.Item
                name="supplierTaxId"
                label={t("suppliers.field.tax")}
                rules={[{ required: true, message: "Vui lòng nhập" }]}
              >
                <Input
                  maxLength={64}
                  disabled={
                    drawer === "editDirectory" &&
                    editingDirectory?.status === "approved"
                  }
                />
              </Form.Item>
              <Form.Item
                name="legalAddress"
                label={t("suppliers.legalAddress")}
                rules={[
                  {
                    required: true,
                    message: "Vui lòng nhập " + t("suppliers.legalAddress"),
                  },
                ]}
              >
                <Input.TextArea
                  maxLength={512}
                  rows={2}
                  disabled={
                    drawer === "editDirectory" &&
                    editingDirectory?.status === "approved"
                  }
                />
              </Form.Item>
              <Form.Item
                name="contactName"
                label={t("suppliers.contactName")}
                rules={[{ required: true }]}
              >
                <Input maxLength={255} />
              </Form.Item>
              <Form.Item
                name="contactEmail"
                label={t("suppliers.contactEmail")}
                rules={[{ required: true, type: "email" }]}
              >
                <Input maxLength={320} />
              </Form.Item>
              <Form.Item
                name="contactPhone"
                label={t("suppliers.contactPhone")}
                rules={[{ required: true }]}
              >
                <Input maxLength={32} />
              </Form.Item>
              <SectionTitle>{t("suppliers.bankDetails")}</SectionTitle>
              <Form.Item name="bankName" label={t("suppliers.bankName")}>
                <Input maxLength={128} />
              </Form.Item>
              <Form.Item
                name="bankAccountNumber"
                label={t("suppliers.bankAccountNumber")}
              >
                <Input maxLength={64} />
              </Form.Item>
              <Form.Item
                name="bankAccountName"
                label={t("suppliers.bankAccountName")}
              >
                <Input maxLength={255} />
              </Form.Item>
              <Form.Item
                name="categories"
                label={t("suppliers.field.categories")}
                rules={[{ required: false }]}
              >
                <Select
                  mode="multiple"
                  optionFilterProp="label"
                  options={categoryOptions}
                />
              </Form.Item>
              {categoryOptions.length === 0 ? (
                <Typography.Text type="secondary">
                  {t("suppliers.noCategories")}
                </Typography.Text>
              ) : null}
            </>
          ) : drawer === "invite" ? (
            <>
              <Form.Item
                name="supplierTaxId"
                label={t("suppliers.field.tax")}
                rules={[{ required: true }]}
              >
                <Input maxLength={64} />
              </Form.Item>
              <Form.Item
                name="categories"
                label={t("suppliers.field.categories")}
              >
                <Select
                  mode="multiple"
                  optionFilterProp="label"
                  options={categoryOptions}
                />
              </Form.Item>
            </>
          ) : (
            <>
              {/* <Form.Item
                name="supplierTenantId"
                label={t('suppliers.field.tenant')}
                extra={
                  editing
                    ? tenantLabel({
                        name: editing?.supplierTenantName,
                        slug: editing?.supplierTenantSlug,
                      })
                    : undefined
                }
              >
                <Input disabled />
              </Form.Item> */}
              <Form.Item name="supplierTaxId" label={t("suppliers.field.tax")}>
                <Input disabled />
              </Form.Item>
            </>
          )}
          {drawer === "edit" ? (
            <Form.Item
              name="categories"
              label={t("suppliers.field.categories")}
            >
              <Select
                mode="multiple"
                optionFilterProp="label"
                options={categoryOptions}
              />
            </Form.Item>
          ) : null}
        </Form>
        {drawer === "edit" && editing?.status === "active" ? (
          <IconActionButton
            danger
            icon={<PauseCircleOutlined />}
            label={t("suppliers.suspend")}
            disabled={busy}
            onClick={() =>
              confirmDialog({
                title: t("suppliers.confirmSuspendTitle"),
                content: t("suppliers.confirmSuspendDesc"),
                okText: t("suppliers.suspend"),
                cancelText: t("common.cancel"),
                danger: true,
                onOk: () => changeStatus("suspend"),
              })
            }
          />
        ) : null}
        {drawer === "edit" && editing?.status === "suspended" ? (
          <IconActionButton
            icon={<PlayCircleOutlined />}
            label={t("suppliers.activate")}
            disabled={busy}
            onClick={() => void changeStatus("activate")}
          />
        ) : null}
      </Drawer>
    </div>
  );
}
