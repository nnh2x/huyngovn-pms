import { useCallback, useEffect, useMemo, useState } from "react";
import { App as AntApp, Button, Card, Form, Input, Select } from "antd";
import type { TableColumnsType } from "antd";
import {
  useBuyerSuppliersApi,
  type BuyerSupplierLink,
} from "../../api/buyer-suppliers";
import { useItemCategoriesApi } from "../../api/item-categories";
import { StatusTag } from "../../components/layout/StatusTag";
import { confirmDialog } from "../../components/ui/ConfirmDialog";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import { ErrorState } from "../../components/ui/ErrorState";
import { PageHeader } from "../../components/ui/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type { ItemCategory } from "../../types/item";
import { formatSupplierName } from "../../utils/format";

export function BuyerSuppliersPage() {
  const { listBuyerSuppliers, inviteBuyerSupplier, updateBuyerSupplierStatus } =
    useBuyerSuppliersApi();
  const { listItemCategories } = useItemCategoriesApi();
  const { message } = AntApp.useApp();

  const { session } = useAuth();
  const { t } = useI18n();
  const [rows, setRows] = useState<BuyerSupplierLink[]>([]);
  const [categories, setCategories] = useState<ItemCategory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm<{
    supplierTaxId: string;
    categories: string[];
  }>();

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      setRows(await listBuyerSuppliers());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [session?.token, listBuyerSuppliers]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!session?.token) return;
    void listItemCategories()
      .then(setCategories)
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Failed to load categories",
        );
      });
  }, [session?.token, listItemCategories]);

  const toggleStatus = useCallback(
    async (
      row: BuyerSupplierLink,
      action: "activate" | "suspend",
    ): Promise<void> => {
      if (!session?.token) return;
      setBusy(true);
      setError(null);
      try {
        await updateBuyerSupplierStatus(row.id, action);
        message.success(t("common.updatedSuccess"));
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Update failed");
      } finally {
        setBusy(false);
      }
    },
    [session?.token, load, updateBuyerSupplierStatus, message, t],
  );

  const columns: TableColumnsType<BuyerSupplierLink> = useMemo(
    () => [
      {
        title: t("suppliers.col.name"),
        key: "supplier",
        render: (_, row) => formatSupplierName(row, row.supplierTenantId),
      },
      {
        title: t("common.status"),
        dataIndex: "status",
        key: "status",
        render: (s: string) => <StatusTag status={s} />,
      },
      {
        title: t("suppliers.col.categories"),
        dataIndex: "categories",
        key: "categories",
        render: (cats: string[]) => cats.join(", ") || "—",
      },
      {
        title: "",
        key: "actions",
        render: (_, row) =>
          row.status === "suspended" ? (
            <Button
              size="small"
              disabled={busy}
              onClick={() => void toggleStatus(row, "activate")}
            >
              {t("suppliers.activate")}
            </Button>
          ) : (
            <Button
              size="small"
              danger
              disabled={busy}
              onClick={() =>
                confirmDialog({
                  title: t("suppliers.confirmSuspendTitle"),
                  content: t("suppliers.confirmSuspendDesc"),
                  okText: t("suppliers.suspend"),
                  cancelText: t("common.cancel"),
                  danger: true,
                  onOk: () => toggleStatus(row, "suspend"),
                })
              }
            >
              {t("suppliers.suspend")}
            </Button>
          ),
      },
    ],
    [busy, toggleStatus, t],
  );

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t("kicker.suppliers")}
        title={t("master.links")}
        description={t("suppliers.desc")}
      />
      {error ? (
        <ErrorState
          message={error}
          onRetry={() => void load()}
          style={{ marginBottom: 16 }}
        />
      ) : null}

      <Card variant="borderless">
        <EnterpriseTable<BuyerSupplierLink>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          pagination={false}
          emptyText={t("suppliers.empty")}
        />
      </Card>

      <Card
        title={t("suppliers.linkExisting")}
        variant="borderless"
        style={{ marginTop: 16 }}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={async (values) => {
            if (!session?.token) return;
            setBusy(true);
            setError(null);
            try {
              await inviteBuyerSupplier({
                supplierTaxId: values.supplierTaxId?.trim() || undefined,
                categories: values.categories ?? [],
              });
              form.resetFields();
              message.success(t("common.saved"));
              await load();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Invite failed");
            } finally {
              setBusy(false);
            }
          }}
        >
          <Form.Item
            name="supplierTaxId"
            label={t("suppliers.field.tax")}
            rules={[{ required: true, message: t("suppliers.needId") }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="categories" label={t("suppliers.field.categories")}>
            <Select
              mode="multiple"
              optionFilterProp="label"
              options={categories
                .filter((c) => c.status === "active")
                .map((c) => ({
                  value: c.code,
                  label: `${c.code} — ${c.name}`,
                }))}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={busy}>
            {t("suppliers.invite")}
          </Button>
        </Form>
      </Card>
    </div>
  );
}
