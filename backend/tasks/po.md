# Technical Implementation – RFQ to Purchase Order (Backend & Frontend)

## 1. Technical Objective

Review và hoàn thiện toàn bộ Backend và Frontend của Purchase Order Module trong PMS.

RFQ, Supplier Quotation, Negotiation, Supplier Selection và Award Management đã hoàn thành.

Task này tập trung triển khai Purchase Order từ Approved RFQ Award, đảm bảo:

- Tự động tạo PO theo Supplier đã được lựa chọn.
- Một RFQ có thể tạo nhiều PO.
- Một PO có thể chứa nhiều Item từ nhiều PR khác nhau.
- Truy xuất chính xác nguồn dữ liệu đến từng PR Line.
- Kế thừa giá cuối cùng sau đàm phán.
- Kế thừa giá vận chuyển theo từng Delivery Location.
- Kế thừa Payment Terms và Delivery Terms.
- Đảm bảo Budget Allocation và Financial Consistency.
- Hoàn thiện UI/UX quản lý PO theo tiêu chuẩn Enterprise Procurement.

Không xây dựng lại RFQ Module nếu nghiệp vụ hiện tại đã đáp ứng.

# PART A – BACKEND IMPLEMENTATION

## 2. Backend Architecture

Sử dụng NestJS và kiến trúc Backend hiện tại.

Review toàn bộ Purchase Order Module trước khi tạo mới hoặc refactor.

Định hướng tổ chức:

```text
purchase-orders/
├── controllers/
│   └── purchase-orders.controller.ts
├── services/
│   ├── purchase-orders.service.ts
│   ├── po-generation.service.ts
│   ├── po-grouping.service.ts
│   ├── po-validation.service.ts
│   ├── po-calculation.service.ts
│   ├── po-source-allocation.service.ts
│   ├── po-budget-integration.service.ts
│   └── po-lifecycle.service.ts
├── entities/
├── repositories/
├── dto/
├── enums/
├── interfaces/
├── validators/
└── purchase-orders.module.ts
```

Đây là cấu trúc định hướng, không bắt buộc tạo tất cả service nếu codebase đã có implementation tương đương.

Không tạo duplicate service hoặc repository.

## 3. Database Design

Review database schema và các entity hiện tại.

Ưu tiên mở rộng cấu trúc đang có.

### 3.1. Purchase Orders

Quản lý thông tin PO Header.

Các field cần review:

| Field | Description |
|---|---|
| id | UUID |
| tenant_id | Tenant reference |
| po_number | Mã đơn đặt hàng |
| source_type | Nguồn tạo PO |
| sourcing_event_id | RFQ reference |
| sourcing_award_id | Approved Award reference |
| supplier_id | Supplier được lựa chọn |
| legal_entity_id | Pháp nhân mua hàng |
| buyer_id | Người phụ trách mua hàng |
| currency_code | Đơn vị tiền tệ |
| exchange_rate | Tỷ giá snapshot |
| payment_terms | Điều kiện thanh toán |
| delivery_terms | Điều kiện giao hàng |
| subtotal_amount | Tổng giá trị hàng hóa |
| shipping_amount | Tổng chi phí vận chuyển |
| discount_amount | Tổng chiết khấu |
| tax_amount | Tổng thuế |
| additional_charges | Chi phí bổ sung |
| total_amount | Tổng giá trị PO |
| status | Trạng thái PO |
| version | Optimistic locking |
| created_by | Người tạo |
| created_at | Thời điểm tạo |
| updated_at | Thời điểm cập nhật |
| approved_by | Người duyệt |
| approved_at | Thời điểm duyệt |
| issued_at | Thời điểm phát hành |

Không lưu một PR ID duy nhất trên PO Header nếu một PO có thể chứa nhiều PR.

### 3.2. Purchase Order Lines

Quản lý từng Item được mua.

| Field | Description |
|---|---|
| id | UUID |
| tenant_id | Tenant reference |
| purchase_order_id | PO Header |
| line_number | Số thứ tự |
| item_id | Item Master reference |
| item_code | Item code snapshot |
| item_name | Item name snapshot |
| item_description | Mô tả Item |
| uom_id | Đơn vị tính |
| ordered_quantity | Số lượng đặt hàng |
| rfq_line_id | RFQ Line reference |
| quotation_line_id | Quotation Line reference |
| award_allocation_id | Award Allocation reference |
| original_unit_price | Giá báo ban đầu |
| unit_price | Giá cuối cùng được Award |
| gross_amount | Giá trị hàng hóa trước chiết khấu |
| discount_amount | Chiết khấu |
| net_amount | Giá trị hàng hóa sau chiết khấu |
| shipping_amount | Chi phí vận chuyển |
| tax_amount | Thuế |
| additional_charges | Chi phí bổ sung |
| total_amount | Tổng giá trị Line |
| received_quantity | Số lượng đã nhận nếu có |
| cancelled_quantity | Số lượng đã hủy nếu có |

Giá PO phải lấy từ Approved Award Snapshot.

Không lấy giá hiện tại từ Item Master hoặc quotation mới nhất.

### 3.3. Purchase Order Source Allocations

Quản lý quan hệ giữa PO Line và PR Line.

Đây là thành phần bắt buộc nếu RFQ có khả năng tổng hợp nhiều PR Lines thành một RFQ Line.

| Field | Description |
|---|---|
| id | UUID |
| tenant_id | Tenant reference |
| purchase_order_line_id | PO Line |
| purchase_requisition_id | Source PR |
| purchase_requisition_line_id | Source PR Line |
| rfq_line_id | Source RFQ Line |
| allocated_quantity | Số lượng thuộc PR Line |
| allocated_item_amount | Giá trị hàng hóa phân bổ |
| allocated_shipping_amount | Chi phí vận chuyển phân bổ |
| allocated_tax_amount | Thuế phân bổ |
| allocated_total_amount | Tổng giá trị phân bổ |
| cost_center_id | Trung tâm chi phí |
| department_id | Phòng ban |
| fiscal_period_id | Kỳ ngân sách |
| budget_reference_id | Nguồn ngân sách |

Ví dụ:

```text
PO-001 / Line 01 / Laptop / Qty 100

Source Allocation 01:
  PR-001 / Line 01 / Qty 60

Source Allocation 02:
  PR-002 / Line 03 / Qty 40
```

Business Rules:

- Tổng allocated quantity phải bằng ordered quantity.
- Không phân bổ vượt số lượng PR Line được phép mua.
- Không làm mất Source PR Mapping khi gom Item.
- Không sử dụng floating-point thiếu kiểm soát khi phân bổ chi phí.
- Xử lý rounding residual theo financial convention hiện tại.

### 3.4. Purchase Order Delivery Schedules

Quản lý nhiều địa điểm và nhiều đợt giao hàng.

| Field | Description |
|---|---|
| id | UUID |
| tenant_id | Tenant reference |
| purchase_order_line_id | PO Line |
| delivery_location_id | Địa điểm giao hàng |
| delivery_address_snapshot | Địa chỉ giao hàng |
| scheduled_quantity | Số lượng giao |
| requested_delivery_date | Ngày yêu cầu |
| confirmed_delivery_date | Ngày giao xác nhận |
| shipping_amount | Giá vận chuyển |
| delivery_terms | Điều kiện giao hàng nếu áp dụng theo schedule |
| received_quantity | Số lượng đã nhận |
| delivery_status | Trạng thái giao hàng |

Tổng scheduled quantity phải bằng ordered quantity đối với PO yêu cầu phân bổ giao hàng đầy đủ.

Không nhân trùng shipping cost theo số lượng nếu giá vận chuyển được khai báo theo chuyến hoặc theo đơn hàng.

### 3.5. Purchase Order Generation Tracking

Nếu cần, bổ sung cơ chế theo dõi từng lần tạo PO.

Quản lý:

- RFQ ID.
- Award ID.
- Award Version.
- Generation Request ID.
- Idempotency Key.
- Grouping Key.
- Generated PO IDs.
- Generation Status.
- Error Details.
- Created By.
- Started At.
- Completed At.

Ưu tiên sử dụng job tracking hoặc transaction tracking hiện có.

## 4. PO Generation Engine

Backend phải tự đọc Approved Award và xác định danh sách PO cần tạo.

Không tin tưởng danh sách Supplier, Item, Quantity hoặc Amount do Frontend gửi lên.

### Processing Flow

```text
Load Approved Award
        ↓
Validate Tenant & References
        ↓
Validate Award Version
        ↓
Load Award Allocations
        ↓
Load Source PR Allocations
        ↓
Validate Remaining Quantities
        ↓
Resolve Approved Price Snapshot
        ↓
Resolve Delivery Schedules
        ↓
Build PO Groups
        ↓
Calculate Financial Amounts
        ↓
Validate Budget
        ↓
Generate Purchase Orders
        ↓
Generate Purchase Order Lines
        ↓
Generate Source Allocations
        ↓
Generate Delivery Schedules
        ↓
Apply Budget Transactions
        ↓
Reconcile Award vs Purchase Orders
        ↓
Update RFQ & PR Fulfillment
```

Toàn bộ thao tác ghi dữ liệu quan trọng phải được thực hiện trong transaction phù hợp.

## 5. Automatic PO Grouping Engine

Xây dựng grouping logic dựa trên Approved Award Allocations.

Grouping key tối thiểu:

```typescript
interface PurchaseOrderGroupingKey {
  tenantId: string;
  supplierId: string;
  legalEntityId: string;
  currencyCode: string;
  paymentTermsKey: string;
  deliveryTermsKey?: string;
}
```

Review các điều kiện bắt buộc phải đồng nhất trên PO Header hiện tại.

Không tự động gom các allocation có điều kiện thương mại không tương thích.

Không tự động tách theo PR nếu không có yêu cầu nghiệp vụ.

Không tự động tách theo Delivery Location nếu PO hỗ trợ nhiều địa điểm.

### Example

```text
RFQ-001

Item A / PR-001 / Supplier A
Item B / PR-001 / Supplier B
Item C / PR-002 / Supplier A
Item D / PR-003 / Supplier C

Generated:

PO-001 / Supplier A
  Item A / PR-001
  Item C / PR-002

PO-002 / Supplier B
  Item B / PR-001

PO-003 / Supplier C
  Item D / PR-003
```

Nếu Supplier A có hai Currency hoặc Payment Terms không tương thích thì phải tách thành hai PO.

Grouping result cần trả về lý do gom hoặc tách PO.

## 6. Backend Financial Calculation

Backend là Single Source of Truth cho các giá trị tài chính.

Tính toán:

```text
Gross Item Amount =
    Ordered Quantity × Approved Unit Price

Net Item Amount =
    Gross Item Amount - Item Discount

Line Total =
    Net Item Amount
  + Allocated Shipping Amount
  + Allocated Additional Charges
  + Applicable Tax
```

PO Grand Total phải tuân thủ cấu trúc chi phí và thuế hiện tại.

Phân biệt:

- Item-level charges.
- Delivery-level charges.
- PO-level charges.

Không cộng trùng Header Charges và Line Charges.

Không tự ý thay đổi giá trị Approved Award khi tạo PO.

Sử dụng decimal library hoặc numeric precision hiện tại.

Không cộng trực tiếp các Currency khác nhau nếu chưa quy đổi về cùng reporting currency.

## 7. Backend Validation Engine

### Blocking Validations

- Award chưa Approved.
- Award thuộc tenant khác.
- Award Allocation không hợp lệ.
- Supplier không khớp Approved Award.
- Thiếu Source PR Mapping bắt buộc.
- Số lượng vượt Awarded Quantity.
- Số lượng vượt Remaining PR Quantity.
- Thiếu Approved Price Snapshot.
- Currency không hợp lệ.
- Payment Terms chưa hoàn tất nếu bắt buộc.
- Delivery Terms chưa hoàn tất nếu bắt buộc.
- Delivery Quantity không khớp.
- Budget không đáp ứng business rules.
- Allocation đã được chuyển thành PO.
- Award Version đã thay đổi.
- Tổng giá trị PO không khớp Award ngoài rounding tolerance.

### Warning Validations

- Expected Delivery Date chưa được xác nhận.
- Supplier Master Data có thay đổi so với snapshot.
- PO có nhiều Source PRs.
- PO có nhiều Cost Centers.
- PO có nhiều Delivery Locations.
- Giá trị PO cao hơn PR Estimated Amount.

Warning không được tự động chuyển thành blocking nếu chưa có business rule tương ứng.

### Validation Response

```typescript
interface PurchaseOrderValidationIssue {
  code: string;
  severity: 'blocking' | 'warning';
  messageKey: string;
  params?: Record<string, unknown>;
  supplierId?: string;
  awardAllocationId?: string;
  prLineId?: string;
  rfqLineId?: string;
}

interface PurchaseOrderValidationResult {
  isValid: boolean;
  blockingIssues: PurchaseOrderValidationIssue[];
  warnings: PurchaseOrderValidationIssue[];
}
```

Sử dụng error code có cấu trúc để Frontend hỗ trợ i18n và hiển thị đúng vị trí lỗi.

## 8. API Contract

Review và tái sử dụng các endpoint hiện có.

Các capability cần hỗ trợ:

```http
GET /sourcing-events/:id/purchase-orders

GET /sourcing-events/:id/purchase-order-generation-preview

POST /sourcing-events/:id/generate-purchase-orders

GET /purchase-orders

GET /purchase-orders/:id

GET /purchase-orders/:id/lines

GET /purchase-orders/:id/source-documents

GET /purchase-orders/:id/delivery-schedules

GET /purchase-orders/:id/budget-allocations

GET /purchase-orders/:id/activity-history

PATCH /purchase-orders/:id

POST /purchase-orders/:id/submit

POST /purchase-orders/:id/approve

POST /purchase-orders/:id/reject

POST /purchase-orders/:id/issue

POST /purchase-orders/:id/cancel
```

Không bắt buộc tạo mới endpoint nếu hệ thống đã có capability tương đương.

### 8.1. Generation Preview Response

```typescript
interface PurchaseOrderGenerationPreview {
  rfqId: string;
  rfqNumber: string;
  awardId: string;
  awardVersion: number;
  previewToken: string;

  summary: {
    totalSuppliers: number;
    totalSourcePRs: number;
    totalItems: number;
    expectedPurchaseOrders: number;
    allocationCoverage: number;
    currencyTotals: CurrencyAmount[];
  };

  groups: PurchaseOrderPreviewGroup[];

  validation: PurchaseOrderValidationResult;
}
```

Mỗi Preview Group bao gồm:

- Group ID.
- Grouping Key.
- Grouping Reason.
- Supplier.
- Legal Entity.
- Currency.
- Payment Terms.
- Delivery Terms.
- Line Items.
- Source PR Allocations.
- Delivery Schedules.
- Financial Summary.
- Validation Results.

### 8.2. Generate Purchase Orders Request

```typescript
interface GeneratePurchaseOrdersRequest {
  awardId: string;
  awardVersion: number;
  previewToken: string;
  idempotencyKey: string;
}
```

Frontend không gửi lại giá trị Unit Price, Supplier hoặc Quantity để Backend sử dụng trực tiếp.

Backend phải revalidate toàn bộ dữ liệu tại thời điểm Generate.

Preview Token chỉ dùng để xác định tính nhất quán của preview, không thay thế server-side validation.

### 8.3. Generation Response

```typescript
interface GeneratePurchaseOrdersResponse {
  status:
    | 'completed'
    | 'partially_completed'
    | 'failed';

  rfqId: string;
  awardId: string;

  purchaseOrders: {
    id: string;
    poNumber: string;
    supplierId: string;
    supplierName: string;
    itemCount: number;
    totalAmount: string;
    currencyCode: string;
  }[];

  reconciliation: {
    isMatched: boolean;
    missingAllocations: number;
    duplicateAllocations: number;
    amountDifferences: CurrencyAmount[];
  };

  errors: PurchaseOrderValidationIssue[];
}
```

Sử dụng string hoặc financial decimal type theo convention hiện tại cho các monetary amount.

## 9. Transaction & Idempotency

Đảm bảo không tạo trùng PO trong các trường hợp:

- Double-click.
- API retry.
- Network timeout.
- Concurrent requests.
- Queue retry.
- Browser refresh.
- Nhiều Buyer cùng thao tác.

Sử dụng:

- Database transaction.
- Unique constraint phù hợp.
- Row locking hoặc optimistic locking.
- Idempotency key.
- Award allocation consumption tracking.

Không chỉ disable nút Generate trên Frontend để ngăn duplicate.

Ưu tiên atomic generation nếu toàn bộ PO Groups có thể xử lý trong cùng transaction.

Nếu một Group thất bại trong atomic mode, rollback toàn bộ transaction.

Nếu cần partial generation cho dữ liệu lớn, sử dụng transaction độc lập theo Group và recovery mechanism rõ ràng.

Không kết hợp hai cơ chế theo cách gây trạng thái không nhất quán.

## 10. Budget Integration

Review Budget Module hiện tại.

Kế thừa ngân sách từ từng Source PR Allocation.

Không chỉ xác định ngân sách dựa trên PO Header.

Phải xử lý:

- Reserved Amount.
- Committed Amount.
- Remaining Reservation.
- Budget Variance.
- Available Budget.
- Fiscal Period.
- Cost Center.
- Budget Reference.

Tuân thủ Budget Lifecycle hiện tại.

Không ghi nhận commitment tại nhiều bước gây double-counting.

Không update hoặc delete trực tiếp immutable Budget Ledger.

Sử dụng adjustment hoặc reversal mechanism hợp lệ khi PO bị hủy hoặc điều chỉnh.

## 11. Background Job Processing

Review cơ chế Queue và Background Jobs hiện tại.

Đối với RFQ thông thường, có thể tạo PO đồng bộ nếu transaction hoàn thành nhanh.

Đối với RFQ có số lượng Item và PO Groups lớn, cân nhắc sử dụng background job.

Không bắt buộc sử dụng queue cho mọi request.

Nếu sử dụng queue, cần hỗ trợ:

- Queued.
- Processing.
- Completed.
- Partially Completed.
- Failed.
- Retry.

Job response phải có:

- Job ID.
- Total Groups.
- Processed Groups.
- Success Count.
- Failed Count.
- Progress Percentage.
- Error Details.
- Generated PO References.

Frontend có thể theo dõi tiến độ bằng polling hoặc cơ chế realtime hiện có.

Không yêu cầu mở thêm kết nối realtime nếu polling đã đáp ứng.

## 12. Database Performance

Review và bổ sung index phù hợp cho các truy vấn:

- Tenant + PO Number.
- Tenant + Supplier.
- Tenant + Status.
- Tenant + Created Date.
- Tenant + RFQ Reference.
- Tenant + Award Reference.
- PO Line + Award Allocation.
- Source PR Line Reference.
- Delivery Location Reference.

Sử dụng batch queries và bulk insert phù hợp.

Tránh N+1 query khi load:

- PO List.
- Source PRs.
- PO Line Items.
- Supplier Information.
- Delivery Schedules.
- Budget Allocations.

Không load toàn bộ PO Detail Relations trong API PO List.

## 13. Backend Security

- Validate tenant isolation trên mọi query.
- Validate tất cả reference thuộc đúng tenant.
- Không tin tưởng financial amount do Frontend gửi.
- Không cho Supplier truy cập PO của Supplier khác.
- Không cho sửa Approved Award Snapshot từ PO.
- Không expose thông tin ngân sách nội bộ sang Supplier Portal.
- Không expose quotation của Supplier khác.
- Không tạo hệ thống RBAC mới ngoài phạm vi task.
- Tái sử dụng authentication và access guard hiện tại.

# PART B – FRONTEND IMPLEMENTATION

## 14. Frontend Architecture

Sử dụng stack hiện tại của PMS:

- React 19.
- TypeScript.
- Vite.
- Ant Design 5.
- Redux Toolkit.
- RTK Query.
- React Router.
- EnterpriseTable.
- Existing Workspace Layout.
- Existing Theme Tokens.

Định hướng cấu trúc:

```text
frontend/src/
├── api/
│   └── purchase-orders.ts
├── pages/
│   └── buyer/
│       ├── PurchaseOrderListPage.tsx
│       └── PurchaseOrderDetailPage.tsx
├── features/
│   └── purchase-orders/
│       ├── components/
│       ├── hooks/
│       ├── types/
│       ├── utils/
│       └── constants/
└── locales/
    ├── en/
    └── vi/
```

Điều chỉnh theo cấu trúc thực tế của codebase.

Không tạo thêm feature architecture mới nếu dự án đã có convention tương đương.

## 15. RFQ Detail Integration

Bổ sung hoặc hoàn thiện khu vực Purchase Orders trên RFQ Detail.

Hiển thị:

- Award Status.
- PO Generation Status.
- Expected Purchase Orders.
- Generated Purchase Orders.
- Remaining Allocations.
- Allocation Coverage.
- Total Award Value.
- Total Generated PO Value.

CTA thay đổi theo trạng thái:

| State | Action |
|---|---|
| Award chưa Approved | Review Award |
| Award Approved | Generate Purchase Orders |
| Generation Processing | View Progress |
| Generation Partial | Generate Remaining POs |
| Generation Failed | Review Error / Retry |
| Generation Completed | View Purchase Orders |

Không tạo thêm tab nếu RFQ Detail đã có khu vực phù hợp.

## 16. Purchase Order Generation Workspace

Khi Buyer chọn Generate Purchase Orders, mở Preview Workspace.

Nếu dữ liệu ít có thể sử dụng Modal lớn.

Nếu RFQ có nhiều Item hoặc nhiều Supplier, ưu tiên Full-screen Drawer hoặc Dedicated Workspace.

### Layout

```text
┌───────────────────────────────────────────────┐
│ Generate Purchase Orders                      │
│ RFQ Reference / Award Reference               │
├───────────────────────────────────────────────┤
│ Suppliers | Items | PRs | Expected POs         │
│ Award Value | PO Value | Coverage              │
├───────────────────────────────────────────────┤
│ Validation Summary                            │
├───────────────────────────────────────────────┤
│ Supplier A – PO Group 01                      │
│   Line Items                                  │
│   Source PRs                                  │
│   Delivery Locations                          │
│   Financial Summary                           │
├───────────────────────────────────────────────┤
│ Supplier B – PO Group 02                      │
├───────────────────────────────────────────────┤
│ Supplier C – PO Group 03                      │
├───────────────────────────────────────────────┤
│ Cancel | Refresh Preview | Generate 3 POs      │
└───────────────────────────────────────────────┘
```

Header và Footer Action cố định.

Chỉ phần nội dung ở giữa được cuộn.

Không sử dụng page scroll vô hạn.

### Group Navigation

Đối với nhiều PO Groups, bổ sung:

- Search Supplier.
- Filter Validation Status.
- Expand All.
- Collapse All.
- Jump to Supplier.
- Show Blocking Issues Only.
- Show Warnings Only.

Mỗi Group có Supplier Name, Currency, Payment Terms, Item Count và Total Amount.

## 17. PO Line Item Preview Table

Sử dụng EnterpriseTable và Grouped Column Header.

### Item Information

- Line No.
- Item Code.
- Item Name.
- Quantity.
- UOM.

### Source Documents

- PR Number.
- PR Line.
- RFQ Line.
- Quotation Reference.

### Pricing Information

- Original Unit Price.
- Final Negotiated Unit Price.
- Price Difference.
- Item Amount.
- Shipping Amount.
- Tax.
- Discount.
- Total Amount.

### Delivery Information

- Delivery Location.
- Delivery Quantity.
- Delivery Date.

### Validation

- Status.
- Warning.
- Blocking Issue.

Các cột Item Code và Item Name nên được cố định khi cuộn ngang.

Không hiển thị quá nhiều cột mặc định.

Cho phép Show/Hide Columns theo EnterpriseTable hiện tại.

### Expandable Row

Khi một PO Line có nhiều Source PRs hoặc Delivery Locations, cho phép mở rộng dòng.

Hiển thị:

- Source PR Allocation Table.
- Delivery Schedule Table.
- Budget Allocation Table.
- Price Breakdown.

Không gộp nhiều Source PRs thành một chuỗi text khiến Buyer không thể kiểm tra số lượng và giá trị tương ứng.

## 18. Purchase Order List Workspace

Thiết kế PO List Page theo chuẩn PMS.

### Header

- Page Title.
- Total Records.
- Refresh.
- Export nếu có.
- Filter Dropdown.
- Column Settings.

### Summary Cards

- Total POs.
- Draft.
- Pending Approval.
- Approved.
- Issued.
- Completed.
- Total PO Value.

Summary Cards phải đồng bộ Backend.

Không tính summary từ dữ liệu của một trang pagination.

### Table

| Column | Requirement |
|---|---|
| PO Number | Click mở Detail |
| Supplier | Supplier Code + Name |
| Source RFQ | Click mở RFQ |
| Source PRs | Hiển thị nhiều PR |
| Items | Số Line Items |
| PO Date | Ngày tạo |
| Delivery Date | Ngày giao dự kiến |
| Amount | Format theo Currency |
| Payment Terms | Điều kiện thanh toán |
| Status | PO Lifecycle |
| Approval | Approval Status |
| Buyer | Người phụ trách |
| Actions | Contextual Actions |

### Filters

- PO Number.
- Supplier.
- RFQ Number.
- PR Number.
- Item Code.
- Item Name.
- Department.
- Cost Center.
- Buyer.
- Currency.
- Status.
- Approval Status.
- Date Range.

Filter phải được xử lý tại Backend nếu dữ liệu phân trang server-side.

Giữ lại filter, page index và scroll position khi quay lại từ PO Detail.

## 19. Purchase Order Detail Workspace

Thiết kế PO Detail với Header cố định và nội dung theo Tabs.

### Header

- PO Number.
- Supplier Name.
- PO Status.
- Approval Status.
- Source RFQ.
- Total Amount.
- Currency.
- Primary Action.
- More Actions.

### Financial Summary

- Gross Item Amount.
- Discount.
- Net Item Amount.
- Shipping.
- Additional Charges.
- Tax.
- Grand Total.

### Tabs

**Overview**

General Information, Supplier Information, Commercial Terms và Financial Summary.

**Line Items**

Danh sách Item, Source PR, giá, số lượng, Delivery Locations và Award References.

**Delivery Schedule**

Chi tiết từng địa điểm, đợt giao, số lượng và ngày giao.

**Budget Allocation**

Chi tiết ngân sách theo PR Line, Cost Center và Fiscal Period.

**Related Documents**

PR, RFQ, Quotation, Negotiation, Award và các PO cùng RFQ.

**Terms & Conditions**

Payment Terms, Delivery Terms và các điều kiện đã xác nhận.

**Attachments**

Các tài liệu liên quan.

**Activity History**

Audit Timeline.

Lazy-load các tab có dữ liệu lớn.

Không fetch toàn bộ dữ liệu của mọi tab ngay khi mở PO Detail.

## 20. Source Document Traceability UI

Bổ sung Source Document Panel hoặc Drawer.

Khi Buyer chọn một PO Line, hiển thị chuỗi dữ liệu:

```text
PR-001 / Line 03
        ↓
RFQ-005 / Line 07
        ↓
Quotation QT-012 / Line 07
        ↓
Negotiation Revision 03
        ↓
Approved Award Allocation
        ↓
PO-009 / Line 02
```

Hiển thị:

- Requested Quantity.
- Awarded Quantity.
- Ordered Quantity.
- Original Quotation Price.
- Negotiated Price.
- Approved Award Price.
- PO Price.
- Source Budget.
- Delivery Location.

Cho phép điều hướng đến từng document.

Không làm mất trạng thái PO Detail khi Buyer quay lại.

## 21. Price Breakdown Component

Xây dựng shared component để hiển thị chi tiết giá.

Ví dụ:

```text
Original Unit Price       120,000 VND
Negotiated Unit Price     100,000 VND
Unit Price Reduction       20,000 VND
Ordered Quantity              100 PCS

Gross Item Amount      10,000,000 VND
Discount                  500,000 VND
Net Item Amount         9,500,000 VND
Shipping                1,000,000 VND
Tax                     1,050,000 VND
Grand Total            11,550,000 VND
```

Đây là ví dụ minh họa, công thức thuế thực tế phải lấy từ Backend.

Không tự tính lại authoritative financial amounts tại component.

Component chỉ format và trình bày dữ liệu Backend trả về.

## 22. PO Generation Progress UI

Nếu Backend xử lý bằng background job, hiển thị progress modal hoặc notification drawer.

Thông tin:

- Total PO Groups.
- Processing Group.
- Completed Groups.
- Failed Groups.
- Progress Percentage.
- Generated PO Numbers.
- Error Details.

Cho phép Buyer đóng modal nếu job vẫn tiếp tục xử lý.

Khi quay lại RFQ, phải khôi phục generation status từ Backend.

Không sử dụng local state làm nguồn duy nhất để theo dõi job.

Nếu Backend hỗ trợ retry phần thất bại, hiển thị Retry Failed Groups.

Không hiển thị thành công khi Backend chưa xác nhận hoàn thành.

## 23. RTK Query Integration

Review domain API hiện tại.

Bổ sung các hooks tương ứng nếu chưa có:

```typescript
useGetPurchaseOrdersQuery
useGetPurchaseOrderDetailQuery
useGetPurchaseOrderLinesQuery
useGetPurchaseOrderPreviewQuery
useGeneratePurchaseOrdersMutation
useGetPurchaseOrderSourceDocumentsQuery
useGetPurchaseOrderDeliverySchedulesQuery
useGetPurchaseOrderBudgetAllocationsQuery
useGetPurchaseOrderActivityHistoryQuery
useSubmitPurchaseOrderMutation
useApprovePurchaseOrderMutation
useRejectPurchaseOrderMutation
useIssuePurchaseOrderMutation
useCancelPurchaseOrderMutation
```

### Cache Management

Sử dụng cache tags phù hợp:

- PurchaseOrder.
- PurchaseOrderList.
- PurchaseOrderLine.
- SourcingEvent.
- SourcingAward.
- PurchaseRequisition.
- BudgetSummary.

Sau khi Generate PO thành công:

- Invalidate PO List.
- Invalidate RFQ Detail.
- Invalidate Award Generation Status.
- Invalidate PR Fulfillment.
- Invalidate Budget Summary nếu có thay đổi ngân sách.

Không reset toàn bộ RTK Query cache sau mỗi mutation.

Không refetch toàn bộ application.

Reset cache phù hợp khi thay đổi tenant hoặc session.

## 24. Frontend State Management

Phân biệt Server State và UI State.

### Server State

Quản lý bằng RTK Query:

- PO List.
- PO Detail.
- Generation Preview.
- Financial Amounts.
- Validation.
- Generation Status.
- Budget Allocation.

### UI State

Quản lý bằng local state hoặc Redux khi thực sự cần:

- Active Tab.
- Expanded Rows.
- Selected Columns.
- Filter State.
- Drawer Visibility.
- Modal Visibility.
- Scroll Position.

Không copy toàn bộ API response vào Redux Slice nếu RTK Query đã quản lý.

Không sử dụng nhiều nguồn state cho cùng một dữ liệu nghiệp vụ.

## 25. Frontend Performance Optimization

Đảm bảo UI không bị khựng khi:

- Mở PO Detail.
- Chuyển Tab.
- Mở Drawer.
- Expand PO Group.
- Expand Line Item.
- Thay đổi Filter.
- Cuộn bảng có nhiều Items.

Yêu cầu:

- Route-level lazy loading.
- Tab-level lazy loading.
- Memoized Table Columns.
- Memoized derived data.
- Stable row keys.
- Server-side pagination.
- Debounced search.
- Virtualized table khi cần.
- Không render toàn bộ nested tables đồng thời.
- Chỉ mount nội dung Expand Row khi mở.
- Không tạo nhiều Form Instance không cần thiết.
- Skeleton theo từng content section.
- Giữ layout ổn định trong lúc loading.
- Tránh layout shift.
- Không block toàn bộ page khi chỉ một API đang loading.
- Không sử dụng full-page spinner cho mọi thao tác.

Review React Profiler và browser performance khi xử lý RFQ/PO có lượng dữ liệu lớn.

Không chỉ đánh giá hiệu năng dựa trên API response time.

## 26. Shared Components

Ưu tiên tái sử dụng hoặc mở rộng các component:

```text
PurchaseOrderStatusBadge
PurchaseOrderSummaryCards
PurchaseOrderGenerationPreview
PurchaseOrderPreviewGroup
PurchaseOrderLineTable
PurchaseOrderSourceAllocationTable
PurchaseOrderDeliveryScheduleTable
PurchaseOrderBudgetAllocationTable
PurchaseOrderPriceBreakdown
PurchaseOrderValidationPanel
PurchaseOrderGenerationProgress
PurchaseOrderDocumentTraceability
PurchaseOrderActivityTimeline
PurchaseOrderActionBar
```

Tách component theo trách nhiệm.

Không đưa toàn bộ logic vào một page component.

Không tạo component mới nếu Enterprise Design System đã có component tương đương.

## 27. Error Handling & UX

Phân biệt các trạng thái:

- Initial Loading.
- Refreshing.
- Empty.
- Validation Failed.
- Network Error.
- Conflict.
- Partial Success.
- Success.

Nếu Award Version thay đổi sau khi Buyer mở Preview:

- Hiển thị thông báo Preview is outdated.
- Disable Generate.
- Yêu cầu Refresh Preview.
- Không tự động tạo PO bằng dữ liệu mới mà Buyer chưa review.

Nếu lỗi thuộc một Supplier hoặc Item cụ thể:

- Hiển thị lỗi tại Group hoặc Line tương ứng.
- Cho phép điều hướng đến vị trí lỗi.
- Không chỉ hiển thị generic error toast.

## 28. Internationalization

Bổ sung đầy đủ EN/VI cho:

- Page Titles.
- Table Columns.
- Status.
- Actions.
- Validation Messages.
- Grouping Reasons.
- Generation Progress.
- Source Document Labels.
- Financial Labels.
- Empty States.
- Confirmation Dialogs.

Không hardcode English hoặc Vietnamese trực tiếp trong component.

Sử dụng locale formatting cho Currency, Number và Date.

# PART C – BACKEND & FRONTEND INTEGRATION

## 29. End-to-End Integration Flow

```text
Frontend requests PO Preview
        ↓
Backend reads Approved Award
        ↓
Backend builds PO Groups
        ↓
Backend validates and calculates
        ↓
Frontend renders Preview
        ↓
Buyer confirms generation
        ↓
Frontend sends Award Version
and Idempotency Key
        ↓
Backend revalidates
        ↓
Backend generates PO transactionally
        ↓
Backend returns generated POs
        ↓
Frontend invalidates relevant cache
        ↓
RFQ displays generated POs
        ↓
Buyer opens PO Detail
```

Backend và Frontend phải thống nhất API contract trước khi triển khai.

Không để Frontend suy đoán nghiệp vụ dựa trên field không đầy đủ.

## 30. Responsibility Separation

### Backend Responsibilities

- Supplier grouping.
- PO number generation.
- Approved Award validation.
- Quantity validation.
- Price snapshot.
- Financial calculation.
- Budget transaction.
- Source allocation.
- Delivery allocation.
- Database transaction.
- Idempotency.
- Lifecycle transition.
- Audit logging.
- Reconciliation.

### Frontend Responsibilities

- Preview presentation.
- Supplier Group visualization.
- Source PR visualization.
- Price breakdown.
- Delivery schedule visualization.
- Validation display.
- Confirmation.
- Generation progress.
- Filtering.
- Navigation.
- Contextual actions.
- Error recovery.
- Responsive layout.

Không duplicate Backend Business Rules tại Frontend.

Frontend có thể thực hiện validation sớm để cải thiện UX nhưng Backend luôn phải validate lại.

## 31. Implementation Order

### Step 1 – Existing Codebase Review

Review PO, RFQ, Award, PR và Budget implementation.

Xác định các chức năng đã có và các business gaps.

### Step 2 – Database & Relationships

Hoàn thiện PO Line, Source PR Allocation, Award Reference và Delivery Schedule.

Tạo migration nếu thực sự cần thiết.

### Step 3 – Backend Generation Engine

Hoàn thiện grouping, validation, calculation, transaction và idempotency.

### Step 4 – Preview & API Contract

Hoàn thiện API Preview, Generate và PO Detail.

### Step 5 – Frontend Generation Workspace

Tích hợp từ RFQ Detail, hiển thị PO Groups và confirmation.

### Step 6 – PO Management UI

Hoàn thiện PO List, PO Detail, Source Documents và Delivery Schedule.

### Step 7 – Budget & Lifecycle Integration

Đồng bộ PR Fulfillment, Budget Commitment, RFQ Closure và PO Lifecycle.

### Step 8 – Performance & Data Consistency

Tối ưu database query, API response, cache, table rendering và xử lý dữ liệu lớn.

## 32. Final Deliverables

Sau khi hoàn thành, phải cung cấp:

- Danh sách file Backend đã thêm hoặc sửa.
- Danh sách file Frontend đã thêm hoặc sửa.
- Database migration nếu có.
- API contracts đã triển khai.
- Data model relationships.
- Business rules đã áp dụng.
- Các chức năng đã tái sử dụng.
- Các vấn đề đã xử lý.
- Các giới hạn hoặc nghiệp vụ chưa triển khai.
- Hướng dẫn sử dụng luồng RFQ-to-PO.

Không chỉ đưa ra kế hoạch.

Không chỉ tạo UI mockup.

Không sử dụng mock data thay thế Backend.

Triển khai đầy đủ Backend và Frontend, đảm bảo toàn bộ dữ liệu PO được tạo từ Approved Award thực tế, truy xuất chính xác Item, Supplier, PR, RFQ, giá mua, số lượng, địa điểm giao hàng và ngân sách.