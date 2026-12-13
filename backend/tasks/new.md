# Implement Payment Terms & Delivery Terms – PMS Enterprise

## 1. Objective

Phân tích source code hiện tại và triển khai chức năng quản lý hai nhóm điều kiện mua hàng:

- Payment Terms – Điều kiện thanh toán.
- Delivery Terms – Điều kiện giao hàng.

Đảm bảo khả năng tái sử dụng xuyên suốt quy trình:

**Master Data → RFQ → Supplier Quotation → Negotiation → Award → Purchase Order.**

Không hardcode các giá trị nghiệp vụ có thể cấu hình. Đảm bảo hỗ trợ multi-tenant và không ảnh hưởng đến các chức năng hiện tại.

## 2. Navigation & SubMenu

Bổ sung nhóm Procurement Terms trong Master Data:

```text
Master Data
└── Procurement Terms
    ├── Payment Terms
    └── Delivery Terms
```

Sử dụng navigation configuration, routing, icon và workspace layout hiện có của dự án.

## 3. Payment Terms – Điều kiện thanh toán

Xây dựng chức năng khai báo điều kiện thanh toán, hỗ trợ thanh toán một lần hoặc nhiều đợt.

### 3.1. Payment Term Header

| Field                  | Data Type | Description                     |
| ---------------------- | --------- | ------------------------------- |
| Code                   | String    | Mã điều kiện thanh toán    |
| Name                   | String    | Tên điều kiện thanh toán   |
| Description            | Text      | Mô tả                         |
| Payment Type           | Enum      | Single / Installment            |
| Payment Method         | Reference | Phương thức thanh toán      |
| Early Payment Discount | Decimal   | Chiết khấu thanh toán sớm   |
| Early Payment Days     | Integer   | Thời hạn hưởng chiết khấu |
| Additional Terms       | Text      | Điều khoản bổ sung          |
| Is Default             | Boolean   | Điều kiện mặc định        |
| Status                 | Enum      | Active / Inactive               |

### 3.2. Payment Schedule

Cho phép khai báo nhiều đợt thanh toán trong cùng một Payment Term.

| Field              | Data Type | Description                        |
| ------------------ | --------- | ---------------------------------- |
| Sequence           | Integer   | Thứ tự thanh toán               |
| Milestone Name     | String    | Tên đợt thanh toán             |
| Payment Percentage | Decimal   | Tỷ lệ thanh toán                |
| Payment Trigger    | Enum      | Sự kiện kích hoạt thanh toán  |
| Due Days           | Integer   | Số ngày đến hạn sau sự kiện |
| Remark             | Text      | Ghi chú                           |

### 3.3. Payment Trigger Enum

```typescript
enum PaymentTrigger {
  PO_ISSUED = 'po_issued',
  PO_CONFIRMED = 'po_confirmed',
  CONTRACT_SIGNED = 'contract_signed',
  GOODS_SHIPPED = 'goods_shipped',
  GOODS_RECEIVED = 'goods_received',
  INVOICE_RECEIVED = 'invoice_received',
  INVOICE_APPROVED = 'invoice_approved',
  ACCEPTANCE_COMPLETED = 'acceptance_completed',
  WARRANTY_COMPLETED = 'warranty_completed',
  CUSTOM = 'custom',
}
```

Khi chọn CUSTOM, yêu cầu nhập mô tả sự kiện kích hoạt thanh toán. Không tự động tính ngày đến hạn nếu chưa xác định được ngày phát sinh sự kiện.

### 3.4. Payment Method

Quản lý dưới dạng Master Data có thể cấu hình.

Dữ liệu khởi tạo tham khảo:

- Bank Transfer.
- Letter of Credit (L/C).
- Cash.
- Telegraphic Transfer (T/T).
- Cheque.
- Other.

### 3.5. Payment Term Examples

| Code        | Name              | Payment Schedule                                    |
| ----------- | ----------------- | --------------------------------------------------- |
| NET15       | Net 15 Days       | 100% sau 15 ngày nhận hóa đơn                  |
| NET30       | Net 30 Days       | 100% sau 30 ngày nhận hóa đơn                  |
| NET60       | Net 60 Days       | 100% sau 60 ngày nhận hóa đơn                  |
| NET90       | Net 90 Days       | 100% sau 90 ngày nhận hóa đơn                  |
| ADV100      | Full Advance      | 100% khi ký hợp đồng                            |
| ADV30-70    | Advance 30/70     | 30% khi phát hành PO, 70% sau nghiệm thu         |
| ADV50-50    | Advance 50/50     | 50% đặt cọc, 50% sau nhận hàng                 |
| ADV30-60-10 | Milestone Payment | 30% đặt cọc, 60% nhận hàng, 10% sau bảo hành |
| COD         | Cash on Delivery  | 100% khi nhận hàng                                |

### 3.6. Business Rules

- Tổng Payment Percentage của tất cả Payment Schedule phải bằng 100%.
- Payment Type Single chỉ có một Payment Schedule.
- Payment Type Installment phải có ít nhất hai Payment Schedule.
- Due Days không được âm.
- Payment Percentage phải lớn hơn 0 và không vượt quá 100%.
- Không giới hạn số lượng đợt thanh toán bằng hardcode.
- Hỗ trợ thêm, xóa và thay đổi thứ tự Payment Schedule.
- Khoản giữ lại bảo hành được thể hiện dưới dạng một Payment Schedule riêng để tránh tính trùng tỷ lệ thanh toán.
- Payment Due Date thực tế được tính dựa trên ngày phát sinh Payment Trigger.
- Không tính ngày đến hạn thanh toán dựa trên ngày tạo RFQ.
- Không sử dụng floating-point để xử lý giá trị tiền tệ và tỷ lệ thanh toán.
- Early Payment Discount phải nằm trong khoảng 0–100%.
- Early Payment Days phải lớn hơn 0 khi áp dụng chiết khấu thanh toán sớm.

## 4. Delivery Terms – Điều kiện giao hàng

Xây dựng chức năng quản lý các điều kiện giao hàng và vận chuyển.

### 4.1. Delivery Term Fields

| Field                       | Data Type | Description                                |
| --------------------------- | --------- | ------------------------------------------ |
| Code                        | String    | Mã điều kiện giao hàng                |
| Name                        | String    | Tên điều kiện giao hàng               |
| Description                 | Text      | Mô tả                                    |
| Lead Time                   | Integer   | Thời gian cung ứng                       |
| Lead Time Unit              | Enum      | Day / Week / Month                         |
| Lead Time Basis             | Enum      | Calendar Days / Working Days               |
| Lead Time Trigger           | Enum      | Mốc bắt đầu tính thời gian cung ứng |
| Shipping Method             | Reference | Phương thức vận chuyển                |
| Freight Responsibility      | Enum      | Bên chịu chi phí vận chuyển           |
| Shipping Cost Type          | Enum      | Cách tính phí vận chuyển              |
| Allow Partial Delivery      | Boolean   | Cho phép giao hàng nhiều đợt          |
| Allow Early Delivery        | Boolean   | Cho phép giao hàng sớm                  |
| Shipping Insurance Required | Boolean   | Yêu cầu bảo hiểm vận chuyển          |
| Packaging Requirements      | Text      | Yêu cầu đóng gói                      |
| Inspection Required         | Boolean   | Yêu cầu kiểm tra hàng hóa             |
| Delivery Instructions       | Text      | Hướng dẫn giao hàng                    |
| Additional Terms            | Text      | Điều khoản bổ sung                     |
| Is Default                  | Boolean   | Điều kiện mặc định                   |
| Status                      | Enum      | Active / Inactive                          |

### 4.2. Shipping Method

Quản lý dưới dạng Master Data có thể cấu hình.

Dữ liệu khởi tạo tham khảo:

- Road Freight.
- Sea Freight.
- Air Freight.
- Rail Freight.
- Express Delivery.
- Supplier Delivery.
- Buyer Pickup.
- Multimodal Transport.

### 4.3. Freight Responsibility

```typescript
enum FreightResponsibility {
  BUYER = 'buyer',
  SUPPLIER = 'supplier',
  SHARED = 'shared',
}
```

### 4.4. Shipping Cost Type

```typescript
enum ShippingCostType {
  INCLUDED_IN_ITEM_PRICE = 'included_in_item_price',
  SEPARATE_CHARGE = 'separate_charge',
  FREE_SHIPPING = 'free_shipping',
  BUYER_ARRANGED = 'buyer_arranged',
  TO_BE_CONFIRMED = 'to_be_confirmed',
}
```

### 4.5. Lead Time Trigger

```typescript
enum LeadTimeTrigger {
  PO_ISSUED = 'po_issued',
  PO_CONFIRMED = 'po_confirmed',
  CONTRACT_SIGNED = 'contract_signed',
  ADVANCE_PAYMENT_RECEIVED = 'advance_payment_received',
  SPECIFICATION_APPROVED = 'specification_approved',
  CUSTOM = 'custom',
}
```

### 4.6. Delivery Term Examples

| Code    | Name              | Lead Time             | Shipping Responsibility |
| ------- | ----------------- | --------------------- | ----------------------- |
| STD07   | Standard Delivery | 7 ngày               | Supplier                |
| STD15   | Standard Delivery | 15 ngày              | Supplier                |
| STD30   | Standard Delivery | 30 ngày              | Supplier                |
| EXPRESS | Express Delivery  | 2 ngày               | Supplier                |
| PICKUP  | Buyer Pickup      | Theo thỏa thuận     | Buyer                   |
| PARTIAL | Partial Delivery  | Theo lịch giao hàng | Supplier                |

### 4.7. Business Rules

- Lead Time phải lớn hơn hoặc bằng 0.
- Cho phép không xác định Lead Time nếu giao hàng theo lịch thỏa thuận.
- Hỗ trợ giao hàng một lần hoặc nhiều đợt.
- Phân biệt ngày làm việc và ngày theo lịch.
- Nếu sử dụng Working Days, phải tham chiếu lịch làm việc hiện có; không mặc định bỏ qua ngày lễ nếu chưa có cấu hình.
- Shipping Cost thực tế được Supplier khai báo tại Quotation.
- Không lưu chi phí vận chuyển cố định trong Delivery Term Template.
- Không tính trùng chi phí vận chuyển nếu giá Item đã bao gồm phí vận chuyển.
- Delivery Location và Required Delivery Date thực tế được khai báo tại PR/RFQ/PO theo từng Item hoặc từng lịch giao hàng.
- Tái sử dụng Delivery Location Master Data hiện có.
- Kiểm tra tính nhất quán giữa Freight Responsibility và Shipping Cost Type.
- Không cho phép Supplier khai báo phí vận chuyển riêng nếu điều kiện yêu cầu miễn phí vận chuyển và không cho phép sai lệch.
- Tổng số lượng của các đợt giao hàng phải bằng số lượng đặt hàng tương ứng khi lịch giao hàng được xác nhận.

## 5. Master Data Management

Áp dụng thống nhất cho Payment Terms và Delivery Terms.

### Supported Actions

- Create.
- View Detail.
- Edit.
- Duplicate.
- Activate.
- Deactivate.
- Search.
- Filter.
- Reset Filter.
- Refresh.

### Common Fields

- ID.
- Tenant ID.
- Code.
- Name.
- Description.
- Status.
- Is Default.
- Created At.
- Created By.
- Updated At.
- Updated By.

### Business Rules

- Code phải unique trong phạm vi tenant và loại điều kiện.
- Mỗi tenant chỉ có tối đa một cấu hình mặc định cho từng loại điều kiện.
- Điều kiện mặc định phải có trạng thái Active.
- Không cho phép tham chiếu Master Data của tenant khác.
- Chỉ hiển thị bản ghi Active khi lựa chọn cho giao dịch mới.
- Bản ghi Inactive vẫn phải hiển thị được trong dữ liệu lịch sử.
- Không hard delete bản ghi đã được sử dụng trong transaction.
- Hỗ trợ audit trail khi thay đổi dữ liệu.
- Không tự động cập nhật các giao dịch đã phát hành khi Master Data thay đổi.
- Sử dụng transaction để đảm bảo tính nhất quán khi cập nhật Header và Detail.

## 6. RFQ Integration

Bổ sung section Payment & Delivery Terms trong màn hình Create/Edit RFQ.

Buyer có thể:

- Chọn Payment Terms từ Master Data.
- Chọn Delivery Terms từ Master Data.
- Tự động lấy giá trị mặc định của tenant.
- Xem chi tiết điều kiện đã chọn.
- Điều chỉnh giá trị riêng cho RFQ.
- Khai báo điều kiện bắt buộc.
- Khai báo điều kiện được phép đàm phán.
- Cho phép Supplier đề xuất điều kiện khác.
- Khai báo điều kiện giao hàng riêng cho từng Item khi cần thiết.

### Scope

- Payment Terms: mặc định áp dụng ở cấp RFQ Header.
- Delivery Terms: mặc định áp dụng ở cấp RFQ Header, cho phép override theo Item khi có nhu cầu.
- Delivery Location và Required Delivery Date: áp dụng theo từng Item hoặc Delivery Schedule.

Không tự động cập nhật Master Data khi Buyer thay đổi điều kiện trên RFQ.

Khi phát hành RFQ, phải lưu snapshot của toàn bộ điều kiện để đảm bảo tính toàn vẹn lịch sử.

## 7. Supplier Quotation Integration

Khi Supplier nhận được RFQ, hệ thống phải hiển thị đầy đủ Payment Terms và Delivery Terms mà Buyer yêu cầu.

Supplier có thể:

- Chấp nhận điều kiện Buyer yêu cầu.
- Đề xuất điều kiện thay thế nếu được phép.
- Nhập nội dung giải thích.
- Đề xuất Payment Schedule.
- Đề xuất Lead Time.
- Đề xuất lịch giao hàng.
- Khai báo chi phí vận chuyển.
- Khai báo phương thức vận chuyển.

### Response Status

```typescript
enum TermResponseStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  DEVIATION_PROPOSED = 'deviation_proposed',
  REJECTED = 'rejected',
}
```

### Response Configuration

- `isRequired`
- `isNegotiable`
- `allowDeviation`
- `requestedValue`
- `proposedValue`
- `agreedValue`
- `responseStatus`
- `supplierRemark`
- `buyerRemark`

### Business Rules

- Supplier không được submit Quotation nếu chưa phản hồi đầy đủ các điều kiện bắt buộc.
- Supplier không được thay đổi điều kiện Buyer quy định là không cho phép sai lệch.
- Điều kiện Supplier đề xuất phải được validate theo cùng business rules của Master Data.
- Không tự động ghi đè điều kiện Buyer yêu cầu bằng điều kiện Supplier đề xuất.
- Không cho phép Supplier chỉnh sửa báo giá đã submit ngoài quy trình revision hoặc negotiation hiện có.

## 8. Quotation Comparison & Negotiation

Bổ sung khả năng so sánh Payment Terms và Delivery Terms giữa các Supplier.

| Criteria         | Buyer Requirement | Supplier A  | Supplier B  |
| ---------------- | ----------------- | ----------- | ----------- |
| Payment Terms    | Net 60            | Net 30      | Net 60      |
| Advance Payment  | 0%                | 30%         | 0%          |
| Lead Time        | 15 days           | 10 days     | 20 days     |
| Shipping Cost    | Free              | 500,000 VND | Free        |
| Partial Delivery | Allowed           | Allowed     | Not Allowed |
| Shipping Method  | Road              | Road        | Express     |

Yêu cầu:

- Highlight các điều kiện khác với Buyer Requirement.
- Phân biệt Accepted, Pending, Deviation và Rejected.
- Cho phép đàm phán từng điều kiện được phép đàm phán.
- Cho phép đàm phán Payment Schedule.
- Cho phép đàm phán Lead Time và Shipping Cost.
- Lưu lịch sử từng vòng đàm phán.
- Không ghi đè dữ liệu báo giá ban đầu.
- Hiển thị giá trị ban đầu, giá trị đề xuất và giá trị đã thống nhất.
- Hỗ trợ so sánh nhiều Supplier.
- Không tự động đánh giá Supplier tốt hơn chỉ dựa trên Payment Terms hoặc Lead Time.
- Không cho phép Award khi còn điều kiện bắt buộc chưa được giải quyết.

## 9. Purchase Order Integration

Khi tạo PO từ kết quả Award:

- Kế thừa Payment Terms đã thống nhất.
- Kế thừa Payment Schedule đã thống nhất.
- Kế thừa Delivery Terms đã thống nhất.
- Kế thừa Lead Time.
- Kế thừa Delivery Schedule.
- Kế thừa Shipping Cost theo phạm vi được trao thầu.
- Lưu snapshot độc lập tại PO.
- Hỗ trợ trường hợp một RFQ được trao thầu cho nhiều Supplier.
- Không sao chép toàn bộ chi phí vận chuyển sang nhiều PO gây tính trùng.
- Không lấy lại giá trị mới nhất từ Master Data để ghi đè điều kiện đã thống nhất.
- Không tự động tạo giao dịch thanh toán thực tế ngoài phạm vi nghiệp vụ hiện có.

## 10. Database Design

Review toàn bộ database schema hiện tại trước khi tạo bảng mới.

Đề xuất các bảng:

```text
Master Data
├── payment_terms
├── payment_term_schedules
├── payment_methods
├── delivery_terms
└── shipping_methods

Transaction Data
├── rfq_payment_terms
├── rfq_delivery_terms
├── quotation_payment_terms
├── quotation_delivery_terms
├── negotiation_term_revisions
├── purchase_order_payment_terms
└── purchase_order_delivery_terms
```

Tên bảng chỉ mang tính đề xuất. Điều chỉnh theo naming convention và architecture hiện có.

Yêu cầu:

- UUID primary key.
- Tenant isolation.
- Foreign key constraints.
- Unique constraints.
- Appropriate indexes.
- Decimal precision.
- Audit fields.
- Snapshot hoặc versioning cho transaction data.
- Không tạo bảng trùng với Master Data hiện có.
- Không sử dụng JSONB cho toàn bộ dữ liệu nếu làm mất khả năng validation, query, reporting và relational integrity.
- Migration phải đảm bảo không làm mất dữ liệu hiện tại.
- Không yêu cầu bổ sung dữ liệu bắt buộc cho các transaction lịch sử chưa có Payment Terms hoặc Delivery Terms.

## 11. Backend Requirements

- Tuân thủ architecture và module structure hiện tại.
- Xây dựng Entity, DTO, Service, Controller và Migration phù hợp.
- Validation tại Backend, không chỉ tại Frontend.
- Hỗ trợ server-side pagination, search, filter và sorting.
- Kiểm tra tenant isolation tại tất cả API.
- Xử lý transaction cho các thao tác Header/Detail.
- Chuẩn hóa API response và error handling.
- Tái sử dụng shared utilities và common modules.
- Cập nhật Swagger API documentation.
- Không tự xây dựng thêm hệ thống RBAC hoặc Permission Management trong phạm vi task này.
- Tiếp tục sử dụng authentication và tenant context hiện có.

## 12. Frontend & UI/UX Requirements

Sử dụng React, TypeScript, Ant Design và Redux Toolkit/RTK Query theo cấu trúc hiện tại.

### 12.1. List Workspace

- Page Header rõ ràng.
- Nút Create.
- Search.
- Collapsible Filter Panel.
- Reset Filter.
- Refresh API.
- Status Tag.
- Default Indicator.
- Row Actions.
- Fixed Table Header.
- Fixed Pagination.
- Scroll nội dung trong phạm vi workspace.
- Horizontal Scroll khi cần thiết.
- Không để toàn bộ trang cuộn vô hạn.

### 12.2. Payment Terms List

Hiển thị các cột:

- Code.
- Name.
- Payment Type.
- Payment Method.
- Payment Schedule Summary.
- Default.
- Status.
- Last Updated.
- Actions.

Ví dụ Payment Schedule Summary:

- 100% – Net 30.
- 30% Advance / 70% Net 30.
- 30% Advance / 60% Acceptance / 10% Retention.

### 12.3. Delivery Terms List

Hiển thị các cột:

- Code.
- Name.
- Lead Time.
- Shipping Method.
- Freight Responsibility.
- Shipping Cost Type.
- Partial Delivery.
- Default.
- Status.
- Actions.

### 12.4. Create/Edit Workspace

- Chia form theo từng nhóm thông tin nghiệp vụ.
- Không hiển thị tất cả trường không liên quan.
- Conditional Fields theo lựa chọn của người dùng.
- Hiển thị Required Fields rõ ràng.
- Inline Validation.
- Sticky Action Footer.
- Save và Cancel.
- Cảnh báo khi thoát khỏi form chưa lưu.
- Loading, Empty và Error State rõ ràng.

### 12.5. Payment Schedule Builder

Thiết kế editable table cho phép:

- Thêm đợt thanh toán.
- Xóa đợt thanh toán.
- Thay đổi thứ tự.
- Chọn Payment Trigger.
- Nhập tỷ lệ thanh toán.
- Nhập Due Days.
- Tự động tính tổng tỷ lệ thanh toán.
- Hiển thị tỷ lệ còn lại.
- Disable Save khi tổng tỷ lệ khác 100%.
- Hiển thị bản tóm tắt điều kiện thanh toán theo ngôn ngữ dễ hiểu.

### 12.6. Delivery Terms Form

Chia thành các nhóm:

**General Information**

- Code.
- Name.
- Description.

**Lead Time Configuration**

- Lead Time.
- Lead Time Unit.
- Lead Time Basis.
- Lead Time Trigger.

**Shipping Configuration**

- Shipping Method.
- Freight Responsibility.
- Shipping Cost Type.
- Shipping Insurance.

**Delivery Requirements**

- Allow Partial Delivery.
- Allow Early Delivery.
- Packaging Requirements.
- Inspection Required.
- Delivery Instructions.

**Additional Settings**

- Additional Terms.
- Is Default.
- Status.

### 12.7. Performance

- Hạn chế unnecessary re-render.
- Không gọi lại API không cần thiết khi chuyển tab.
- Sử dụng RTK Query cache và tag invalidation hợp lý.
- Lazy load route theo architecture hiện tại.
- Đảm bảo thao tác mở Drawer, Modal và chuyển tab mượt mà.
- Không tạo thêm UI library nếu Ant Design hiện tại đã đáp ứng được.
- Tái sử dụng shared components và design tokens hiện có.

## 13. Implementation Principles

Trước khi triển khai:

1. Review toàn bộ source code Frontend và Backend.
2. Xác định các module và Master Data có thể tái sử dụng.
3. Review nghiệp vụ RFQ, Quotation, Negotiation, Award và PO hiện tại.
4. Xác định các dependency và phạm vi ảnh hưởng.
5. Đề xuất database schema phù hợp với hệ thống hiện tại.
6. Triển khai đầy đủ Backend và Frontend, không chỉ tạo UI mockup.
7. Đảm bảo tương thích với dữ liệu và nghiệp vụ hiện tại.

Không refactor các module không liên quan.

Không hardcode dữ liệu nghiệp vụ.

Không tạo chức năng trùng lặp.

Không triển khai Commercial Terms trong phạm vi task này.

Mục tiêu cuối cùng là xây dựng Payment Terms và Delivery Terms có khả năng mở rộng, quản lý tập trung, hỗ trợ đàm phán và tái sử dụng xuyên suốt quy trình mua hàng doanh nghiệp.
