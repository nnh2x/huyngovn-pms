import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  downloadMasterDataImportTemplate,
  useUploadMasterDataImportMutation,
} from "../../api/master-data-imports";
import {
  App as AntApp,
  Button,
  Descriptions,
  Flex,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
} from "antd";
import { KeywordSearchPanel } from "../ui/CollapsibleSearchPanel";
import { RefreshButton } from "../ui/TableToolbar";
import {
  DownloadOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  SyncOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import {
  useCurrenciesApi,
  type Currency,
  type CurrencyExchangeRate,
} from "../../api/currencies";
import { useI18n } from "../../i18n/LocaleProvider";
import { Badge } from "../ui/Badge";
import {
  useToken,
  IconActionButton,
  MasterPanel,
  DataTable,
  SectionTitle,
} from "./shared";

export function MasterDataCurrenciesPanel() {
  const api = useCurrenciesApi(),
    token = useToken(),
    { t } = useI18n(),
    { message } = AntApp.useApp();
  const [currencies, setCurrencies] = useState<Currency[]>([]),
    [rates, setRates] = useState<CurrencyExchangeRate[]>([]);
  const [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [loadingRates, setLoadingRates] = useState(false),
    [error, setError] = useState<string | null>(null);
  const [currencyPage, setCurrencyPage] = useState(1),
    [currencyLimit, setCurrencyLimit] = useState(20),
    [currencyTotal, setCurrencyTotal] = useState(0);
  const [ratePage, setRatePage] = useState(1),
    [rateLimit, setRateLimit] = useState(20),
    [rateTotal, setRateTotal] = useState(0);
  const [baseCode, setBaseCode] = useState("EUR");
  const [keyword, setKeyword] = useState("");
  const [keywordDraft, setKeywordDraft] = useState("");
  const [rateSearchText, setRateSearchText] = useState("");
  const [currencyModal, setCurrencyModal] = useState<Currency | "new" | null>(
      null,
    ),
    [rateModal, setRateModal] = useState<CurrencyExchangeRate | "new" | null>(
      null,
    );
  const [viewCurrency, setViewCurrency] = useState<Currency | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const [uploadCurrencyImport, uploadState] =
    useUploadMasterDataImportMutation();
  const [currencyForm] = Form.useForm(),
    [rateForm] = Form.useForm();
  const load = useCallback(
    async (page: number, limit: number, search: string) => {
      if (!token) return;
      try {
        const result = await api.list({ page, limit, search });
        setCurrencies(result.data);
        setCurrencyPage(result.meta.page);
        setCurrencyLimit(result.meta.limit);
        setCurrencyTotal(result.meta.total);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    },
    [token, api],
  );
  // The loader updates state only after its API requests settle.
  // oxlint-disable-next-line react(set-state-in-effect)
  useEffect(() => {
    void load(1, 20, "");
  }, [load]);
  const currencyLabel = (id: string) => {
    const c = currencies.find((x) => x.id === id);
    return c ? `${c.code} · ${c.name}` : id;
  };
  const relatedRates = viewCurrency
    ? rates.filter(
        (r) =>
          r.fromCurrencyId === viewCurrency.id ||
          r.toCurrencyId === viewCurrency.id,
      )
    : [];
  async function onImportFile(file?: File): Promise<void> {
    if (!file) return;
    try {
      const job = await uploadCurrencyImport({
        entity: "currencies",
        file,
      }).unwrap();
      message.success(`Import job ${job.id} queued`);
    } catch (e) {
      message.error(
        e instanceof Error ? e.message : "Could not upload import file",
      );
    }
  }
  async function onDownloadTemplate(): Promise<void> {
    try {
      await downloadMasterDataImportTemplate("currencies");
    } catch (e) {
      message.error(
        e instanceof Error ? e.message : "Could not download import template",
      );
    }
  }
  useEffect(() => {
    const onImportComplete = (event: Event) => {
      if (
        (event as CustomEvent<{ entityType: string }>).detail.entityType ===
        "currencies"
      )
        void load(currencyPage, currencyLimit, keyword);
    };
    window.addEventListener("master-data-import-complete", onImportComplete);
    return () =>
      window.removeEventListener(
        "master-data-import-complete",
        onImportComplete,
      );
  }, [load, currencyPage, currencyLimit, keyword]);
  async function searchCurrencyRates(
    currencyId: string,
    search = rateSearchText,
    page = ratePage,
    limit = rateLimit,
  ) {
    setLoadingRates(true);
    try {
      const result = await api.listRates({ currencyId, search, page, limit });
      setRates(result.data);
      setRatePage(result.meta.page);
      setRateLimit(result.meta.limit);
      setRateTotal(result.meta.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoadingRates(false);
    }
  }
  async function openCurrencyDetails(currency: Currency) {
    setViewCurrency(currency);
    setRateSearchText("");
    setRates([]);
    setRatePage(1);
    await searchCurrencyRates(currency.id, "", 1, rateLimit);
  }
  function closeCurrencyDetails() {
    setViewCurrency(null);
    setRates([]);
  }
  function openCurrency(row: Currency | "new") {
    currencyForm.resetFields();
    setCurrencyModal(row);
    currencyForm.setFieldsValue(row === "new" ? { decimalPlaces: 2 } : row);
  }
  function openRate(
    row: CurrencyExchangeRate | "new",
    fromCurrencyId?: string,
  ) {
    rateForm.resetFields();
    setRateModal(row);
    rateForm.setFieldsValue(
      row === "new"
        ? { rate: 1, fromCurrencyId }
        : { ...row, rate: Number(row.rate) },
    );
  }
  async function saveCurrency() {
    const values = await currencyForm.validateFields();
    setBusy(true);
    try {
      if (currencyModal === "new") await api.create(values);
      else if (currencyModal) await api.update(currencyModal.id, values);
      setCurrencyModal(null);
      message.success(
        t(
          currencyModal === "new"
            ? "common.createdSuccess"
            : "common.updatedSuccess",
        ),
      );
      await load(1, currencyLimit, keyword);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  async function saveRate() {
    const values = await rateForm.validateFields();
    setBusy(true);
    try {
      if (rateModal === "new") await api.createRate(values);
      else if (rateModal) await api.updateRate(rateModal.id, values);
      setRateModal(null);
      message.success(
        t(
          rateModal === "new"
            ? "common.createdSuccess"
            : "common.updatedSuccess",
        ),
      );
      await load(currencyPage, currencyLimit, keyword);
      if (viewCurrency) {
        await searchCurrencyRates(
          viewCurrency.id,
          rateSearchText,
          ratePage,
          rateLimit,
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  async function syncFromProvider() {
    setBusy(true);
    try {
      const result = await api.sync(baseCode);
      message.success(
        `Đã lưu ${result.currencyCount} tiền tệ và ${result.rateCount} tỷ giá (${result.rateDate ?? "ngày gần nhất"}) từ ${result.provider}.`,
      );
      await load(1, currencyLimit, keyword);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  function applySearch() {
    const next = keywordDraft.trim();
    setKeyword(next);
    void load(1, currencyLimit, next);
  }
  function resetSearch() {
    setKeywordDraft("");
    setKeyword("");
    void load(1, currencyLimit, "");
  }
  return (
    <>
      <KeywordSearchPanel
        value={keywordDraft}
        onChange={setKeywordDraft}
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
        placeholder="Tìm mã, tên hoặc ký hiệu"
      />
      <MasterPanel title={t("nav.currencies")} error={error}>
        <Flex
          justify="flex-end"
          gap="small"
          wrap="wrap"
          style={{ marginBottom: 16 }}
        >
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
          <Link to="/buyer/master/import-history?entityType=currencies">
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
          <Input
            aria-label="Mã tiền cơ sở"
            value={baseCode}
            onChange={(e) => setBaseCode(e.target.value.toUpperCase())}
            maxLength={3}
            style={{ width: 100 }}
          />
          <IconActionButton
            icon={<SyncOutlined />}
            label="Đồng bộ danh mục & tỷ giá"
            loading={busy}
            onClick={() => void syncFromProvider()}
          />
          <RefreshButton
            onRefresh={() => void load(currencyPage, currencyLimit, keyword)}
            loading={loading}
          />
          <IconActionButton
            type="primary"
            icon={<PlusOutlined />}
            label="Thêm tiền tệ"
            onClick={() => openCurrency("new")}
          />
        </Flex>
        <DataTable
          headers={["Mã", "Tên tiền tệ", "Ký hiệu", "Số lẻ", "Trạng thái", ""]}
          loading={loading}
          rows={currencies.map((c) => [
            c.code,
            c.name,
            c.symbol || "—",
            String(c.decimalPlaces),
            <Badge key={c.id} status={c.status} />,
            <Space key={`actions-${c.id}`}>
              <IconActionButton
                size="small"
                icon={<EyeOutlined />}
                label="Xem chi tiết"
                onClick={() => void openCurrencyDetails(c)}
              />
              <IconActionButton
                size="small"
                icon={<EditOutlined />}
                label="Chỉnh sửa"
                onClick={() => openCurrency(c)}
              />
            </Space>,
          ])}
          pagination={{
            current: currencyPage,
            pageSize: currencyLimit,
            total: currencyTotal,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
          }}
          onPageChange={(page, size) => void load(page, size, keyword)}
        />
        <Modal
          title={
            viewCurrency
              ? `Chi tiết tiền tệ · ${viewCurrency.code}`
              : "Chi tiết tiền tệ"
          }
          open={viewCurrency !== null}
          centered
          width="80vw"
          styles={{
            content: {
              height: "80vh",
              display: "flex",
              flexDirection: "column",
            },
            body: { flex: 1, minHeight: 0, overflowY: "auto" },
          }}
          footer={null}
          onCancel={closeCurrencyDetails}
          destroyOnHidden
        >
          {viewCurrency && (
            <>
              <Descriptions bordered column={2} size="small">
                <Descriptions.Item label="Mã ISO 4217">
                  {viewCurrency.code}
                </Descriptions.Item>
                <Descriptions.Item label="Tên tiền tệ">
                  {viewCurrency.name}
                </Descriptions.Item>
                <Descriptions.Item label="Ký hiệu">
                  {viewCurrency.symbol || "—"}
                </Descriptions.Item>
                <Descriptions.Item label="Số chữ số thập phân">
                  {viewCurrency.decimalPlaces}
                </Descriptions.Item>
                <Descriptions.Item label="Trạng thái">
                  <Badge status={viewCurrency.status} />
                </Descriptions.Item>
              </Descriptions>
              <SectionTitle>Giá trị quy đổi song song</SectionTitle>
              <Space
                style={{
                  width: "100%",
                  justifyContent: "flex-end",
                  marginBottom: 12,
                }}
              >
                <Input.Search
                  aria-label="Tìm tỷ giá"
                  placeholder="Tìm tiền nguồn, tiền đích, tỷ giá, ngày hoặc nguồn"
                  allowClear
                  value={rateSearchText}
                  onChange={(e) => setRateSearchText(e.target.value)}
                  onSearch={(value) =>
                    void searchCurrencyRates(
                      viewCurrency.id,
                      value,
                      1,
                      rateLimit,
                    )
                  }
                  style={{ width: 420 }}
                />
                <IconActionButton
                  type="primary"
                  icon={<PlusOutlined />}
                  label="Thêm tỷ giá"
                  disabled={
                    currencies.filter((c) => c.status === "active").length < 2
                  }
                  onClick={() => openRate("new", viewCurrency.id)}
                />
              </Space>
              <DataTable
                headers={[
                  "Tiền nguồn",
                  "Tiền đích",
                  "Tỷ giá",
                  "Ngày tỷ giá",
                  "Nguồn",
                  "",
                ]}
                loading={loadingRates}
                rows={relatedRates.map((r) => [
                  currencyLabel(r.fromCurrencyId),
                  currencyLabel(r.toCurrencyId),
                  r.rate,
                  r.rateDate,
                  r.source === "frankfurter" ? "Frankfurter" : "Thủ công",
                  <IconActionButton
                    key={`edit-${r.id}`}
                    size="small"
                    icon={<EditOutlined />}
                    label="Chỉnh sửa"
                    onClick={() => openRate(r)}
                  />,
                ])}
                pagination={{
                  current: ratePage,
                  pageSize: rateLimit,
                  total: rateTotal,
                  showSizeChanger: true,
                  pageSizeOptions: [10, 20, 50],
                }}
                onPageChange={(page, size) =>
                  void searchCurrencyRates(
                    viewCurrency.id,
                    rateSearchText,
                    page,
                    size,
                  )
                }
              />
            </>
          )}
        </Modal>
        <Modal
          title={currencyModal === "new" ? "Thêm tiền tệ" : "Chỉnh sửa tiền tệ"}
          open={currencyModal !== null}
          centered
          onCancel={() => setCurrencyModal(null)}
          onOk={() => void saveCurrency()}
          confirmLoading={busy}
          destroyOnHidden
        >
          <Form form={currencyForm} layout="vertical">
            <Form.Item
              name="code"
              label="Mã ISO 4217"
              rules={[{ required: true, len: 3 }]}
            >
              <Input maxLength={3} disabled={currencyModal !== "new"} />
            </Form.Item>
            <Form.Item
              name="name"
              label="Tên tiền tệ"
              rules={[{ required: true }]}
            >
              <Input maxLength={100} />
            </Form.Item>
            <Form.Item name="symbol" label="Ký hiệu">
              <Input maxLength={8} />
            </Form.Item>
            <Form.Item
              name="decimalPlaces"
              label="Số chữ số thập phân"
              rules={[{ required: true }]}
            >
              <InputNumber
                min={0}
                max={6}
                precision={0}
                style={{ width: "100%" }}
              />
            </Form.Item>
            {currencyModal !== "new" && (
              <Form.Item name="status" label="Trạng thái">
                <Select
                  options={[
                    { value: "active", label: "Đang sử dụng" },
                    { value: "inactive", label: "Ngừng sử dụng" },
                  ]}
                />
              </Form.Item>
            )}
          </Form>
        </Modal>
        <Modal
          title={rateModal === "new" ? "Thêm tỷ giá" : "Chỉnh sửa tỷ giá"}
          open={rateModal !== null}
          centered
          onCancel={() => setRateModal(null)}
          onOk={() => void saveRate()}
          confirmLoading={busy}
          destroyOnHidden
        >
          <Form form={rateForm} layout="vertical">
            <Form.Item
              name="fromCurrencyId"
              label="Tiền nguồn"
              rules={[{ required: true }]}
            >
              <Select
                options={currencies
                  .filter((c) => c.status === "active")
                  .map((c) => ({ value: c.id, label: currencyLabel(c.id) }))}
              />
            </Form.Item>
            <Form.Item
              name="toCurrencyId"
              label="Tiền đích"
              rules={[
                { required: true },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    return value && value === getFieldValue("fromCurrencyId")
                      ? Promise.reject(
                          new Error("Tiền nguồn và tiền đích phải khác nhau"),
                        )
                      : Promise.resolve();
                  },
                }),
              ]}
            >
              <Select
                options={currencies
                  .filter((c) => c.status === "active")
                  .map((c) => ({ value: c.id, label: currencyLabel(c.id) }))}
              />
            </Form.Item>
            <Form.Item
              name="rate"
              label="Tỷ giá (1 đơn vị tiền nguồn = bao nhiêu tiền đích)"
              rules={[{ required: true }]}
            >
              <InputNumber
                min={0.0000000001}
                precision={10}
                style={{ width: "100%" }}
              />
            </Form.Item>
          </Form>
        </Modal>
      </MasterPanel>
    </>
  );
}
