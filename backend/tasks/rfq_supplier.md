# Implement RFQ Supplier Selection, Award Management & RFQ Closure

## 1. Objective – Mục tiêu

Review và refactor toàn bộ luồng Supplier Selection, Evaluation, Award Management và RFQ Closure trong hệ thống PMS theo tiêu chuẩn hệ thống Procurement doanh nghiệp.

Hiện tại, PMS đã hỗ trợ:

- Khởi tạo RFQ từ Purchase Requisition.
- Mời nhiều nhà cung cấp tham gia RFQ.
- Supplier khai báo thông tin và gửi báo giá.
- So sánh báo giá giữa các nhà cung cấp.
- Đàm phán giá Item và giá vận chuyển.
- Ghi nhận lịch sử đàm phán.
- Quản lý Payment Terms và Delivery Terms.
- Award và tạo Purchase Order ở mức cơ bản.

Yêu cầu hoàn thiện quy trình từ thời điểm Buyer đã nhận báo giá, thực hiện đàm phán, đánh giá, lựa chọn nhà cung cấp trúng thầu cho đến khi tạo đầy đủ Purchase Order và đóng RFQ.

Một RFQ có thể chứa nhiều Item và nhiều nhà cung cấp tham gia. Hệ thống phải hỗ trợ đồng thời:

- Một nhà cung cấp thắng toàn bộ RFQ.
- Mỗi Item có thể được lựa chọn một nhà cung cấp khác nhau.
- Hệ thống tự động đề xuất phương án lựa chọn tối ưu.
- Buyer có thể chủ động thay đổi nhà cung cấp được đề xuất.
- Tạo nhiều Purchase Order từ một RFQ.

Không giới hạn một RFQ chỉ được Award cho một nhà cung cấp.

---

## 2. General Requirements

- Review toàn bộ Frontend, Backend, Database Schema, Entity, DTO, API, Service và business logic hiện tại trước khi triển khai.
- Kiểm chứng các nghiệp vụ đã có, không mặc định các nhận định trong tài liệu là chính xác nếu chưa kiểm tra source code.
- Phân tích As-Is và To-Be trước khi thực hiện thay đổi.
- Tái sử dụng các service, API, entity, shared component và design system hiện có.
- Không xây dựng lại các chức năng đã hoạt động ổn định.
- Không tạo duplicate business logic.
- Không hardcode dữ liệu, trạng thái, công thức tính hoặc điều kiện nghiệp vụ.
- Đảm bảo backward compatibility với RFQ và quotation đã tồn tại.
- Đảm bảo tenant isolation trên toàn bộ API và database query.
- Không làm ảnh hưởng các nghiệp vụ PR, Budget, RFQ, Negotiation và PO hiện tại.
- Không tự xây dựng một hệ thống phân quyền mới ngoài phạm vi task.
- Hỗ trợ đa ngôn ngữ EN/VI.
- Toàn bộ business validation quan trọng phải được thực hiện tại Backend.

### Technology Stack

Frontend:

- React 19.
- TypeScript.
- Vite.
- Ant Design 5.
- Redux Toolkit.
- RTK Query.
- React Router.
- Existing Enterprise Design System.
- Existing Workspace Layout và EnterpriseTable.

Backend:

- NestJS.
- Tái sử dụng ORM, database architecture, migration convention và service pattern hiện tại.
- Transaction management.
- Existing audit và logging mechanism.

---

## 3. Review Existing Implementation

Ưu tiên review các file và module liên quan:

- `frontend/src/pages/buyer/BuyerSourcingEventDetailPage.tsx`
- `frontend/src/api/sourcing-events.ts`
- `SourcingAwardPanel.tsx`
- `SourcingEvaluationResult`
- `QuotationComparisonRow`
- `sourcing-evaluation.service.ts`
- Sourcing Event Module.
- Supplier Quotation Module.
- Negotiation Module.
- Award Module.
- Purchase Order Module.
- Budget Module.

Kiểm tra các nghiệp vụ:

- Evaluation Criteria.
- Evaluation Scores.
- Weighted Total.
- Price Ranking.
- Quotation Revision.
- Negotiated Item Price.
- Negotiated Shipping Price.
- Multiple Delivery Locations.
- Payment Terms Revision.
- Delivery Terms Revision.
- Award Allocation.
- Purchase Order Generation.
- RFQ Lifecycle.

Xác định chức năng nào đã có, chức năng nào chưa hoàn chỉnh và chức năng nào cần bổ sung.

Không thay thế toàn bộ kiến trúc nếu có thể mở rộng từ implementation hiện tại.

---

## 4. Target Business Workflow

Thiết kế quy trình nghiệp vụ thống nhất:

```text
Purchase Requisition
        ↓
Create RFQ
        ↓
Invite Suppliers
        ↓
Receive Supplier Quotations
        ↓
Open Quotations
        ↓
Compare Quotations
        ↓
Negotiation
        ↓
Finalize Quotations
        ↓
Supplier Eligibility Validation
        ↓
Evaluation & Recommendation
        ↓
Select Award Strategy
        ↓
Supplier Allocation per Item
        ↓
Review Award
        ↓
Save Award Draft
        ↓
Approve Award
        ↓
Generate Purchase Orders
        ↓
Close RFQ
```

Không bắt buộc RFQ phải có đàm phán nếu Buyer chấp nhận báo giá ban đầu.

Tuy nhiên, nếu đã phát sinh đàm phán thì phải xác định rõ phiên bản báo giá cuối cùng được chấp nhận trước khi Approve Award.

---

## 5. Final Negotiated Quotation

Tích hợp với Negotiation History hiện tại.

Mỗi nhà cung cấp có thể có nhiều phiên bản báo giá và nhiều lần đàm phán.

Hệ thống phải phân biệt:

- Initial Quotation.
- Previous Quotation.
- Current Quotation.
- Negotiated Quotation.
- Final Accepted Quotation.
- Award Quotation Snapshot.

Không tự động sử dụng giá thấp nhất từng xuất hiện trong lịch sử đàm phán nếu giá đó chưa được chấp nhận.

### Final Quotation Information

Phiên bản báo giá cuối cùng cần bao gồm:

- Supplier.
- Quotation ID.
- Quotation Revision.
- RFQ Item.
- Quantity.
- UOM.
- Original Unit Price.
- Final Negotiated Unit Price.
- Original Shipping Price.
- Final Negotiated Shipping Price.
- Delivery Location.
- Tax.
- Discount.
- Additional Charges.
- Currency.
- Exchange Rate.
- Payment Terms.
- Delivery Terms.
- Lead Time.
- Quotation Validity.
- Final Total Amount.
- Accepted By.
- Accepted At.

Đối với Item có nhiều Delivery Locations, phải xác định chính xác giá vận chuyển tương ứng với từng địa điểm giao hàng.

Không được cộng nhầm giá vận chuyển giữa các Delivery Locations hoặc sử dụng chung một giá vận chuyển cho tất cả địa điểm khi quotation có khai báo riêng.

Nếu quotation chưa có đàm phán, cho phép sử dụng phiên bản báo giá hợp lệ được Buyer chấp nhận.

---

## 6. Supplier Eligibility Validation

Trước khi xếp hạng hoặc đề xuất nhà cung cấp, hệ thống phải kiểm tra điều kiện hợp lệ theo từng RFQ Item.

### Mandatory Validation

- Supplier đã gửi quotation hợp lệ.
- Quotation đã được mở.
- Quotation chưa hết hiệu lực.
- Supplier có báo giá cho Item tương ứng.
- Supplier đáp ứng số lượng yêu cầu.
- Supplier đáp ứng Item Requirements bắt buộc.
- Supplier đã cung cấp đầy đủ tài liệu bắt buộc.
- Supplier đáp ứng Technical Requirements bắt buộc.
- Quotation không bị Withdrawn, Rejected hoặc Cancelled.
- Giá trị quotation hợp lệ.
- Đơn vị tính và số lượng có thể đối chiếu.
- Currency có thể quy đổi nếu cần so sánh.
- Các điều kiện giao hàng bắt buộc được đáp ứng.

Phân biệt hai nhóm validation:

**Blocking Issues**

Các vấn đề khiến Supplier hoặc Award không đủ điều kiện tiếp tục.

**Warnings**

Các vấn đề Buyer cần xem xét nhưng không nhất thiết phải loại Supplier.

Ví dụ:

- Lead time dài hơn NCC khác.
- Giá cao hơn NCC khác.
- Thời hạn hiệu lực báo giá sắp hết.
- Chỉ có một nhà cung cấp tham gia.
- Điều kiện thanh toán chưa tối ưu.

Supplier không đủ điều kiện vẫn có thể được hiển thị để Buyer tham khảo nhưng phải disable thao tác Award và hiển thị rõ lý do.

Payment Terms hoặc Delivery Terms đang có revision pending có thể cho phép lưu Draft Award nhưng phải chặn Approve.

---

## 7. Award Strategy

Thiết kế hệ thống Award dựa trên Item-Level Allocation.

Không xây dựng các data model riêng biệt cho từng phương thức Award.

### 7.1. Single Supplier Award

Một nhà cung cấp thắng toàn bộ RFQ.

Khi Buyer lựa chọn Supplier:

- Tự động phân bổ toàn bộ RFQ Items cho Supplier đó.
- Tự động lấy giá cuối cùng của từng Item.
- Tự động lấy giá vận chuyển tương ứng.
- Tự động tính tổng giá trị Award.
- Hiển thị Payment Terms và Delivery Terms.
- Hiển thị tổng số lượng và Delivery Locations.

Chỉ cho phép sử dụng Single Supplier Award nếu Supplier có đủ điều kiện cung ứng toàn bộ Items và số lượng yêu cầu.

Nếu Supplier không báo giá đầy đủ Items, hiển thị Missing Item Coverage và không cho Approve phương án này.

### 7.2. Item-Level Award

Cho phép Buyer lựa chọn nhà cung cấp độc lập cho từng RFQ Item.

Ví dụ:

| RFQ Item | Required Qty | Awarded Supplier |
|---|---:|---|
| Item A | 100 | Supplier 01 |
| Item B | 200 | Supplier 02 |
| Item C | 300 | Supplier 01 |
| Item D | 150 | Supplier 03 |

Kết quả:

- Một RFQ có 4 Items.
- Có 3 nhà cung cấp thắng.
- Supplier 01 cung cấp Item A và Item C.
- Supplier 02 cung cấp Item B.
- Supplier 03 cung cấp Item D.

Trong MVP, mỗi RFQ Item chỉ được Award cho một nhà cung cấp với toàn bộ số lượng yêu cầu.

### 7.3. Best Price per Item

Hệ thống tự động đề xuất Supplier có Evaluated Total Cost thấp nhất trong danh sách Supplier đủ điều kiện của từng Item.

Sau khi hệ thống đề xuất:

- Buyer có thể chấp nhận toàn bộ recommendation.
- Buyer có thể thay đổi Supplier của từng Item.
- Buyer có thể reset về recommendation ban đầu.
- Buyer có thể lựa chọn lại toàn bộ phương án.

Không tự động Approve hoặc tạo PO từ recommendation.

### 7.4. Manual Supplier Selection

Buyer chủ động lựa chọn Supplier cho từng Item.

Cho phép:

- Chọn Supplier trên từng dòng.
- Chọn nhiều Item và Apply Supplier.
- Apply Supplier to All Eligible Items.
- Apply Recommended Suppliers.
- Clear Selection.
- Reset Selection.
- Undo thay đổi chưa lưu.

Nếu Buyer chọn Supplier khác recommendation, yêu cầu khai báo lý do lựa chọn theo chính sách nghiệp vụ.

### 7.5. Quantity Split Award – Future Extension

Chuẩn bị data model để hỗ trợ một Item có thể chia số lượng cho nhiều Supplier trong tương lai.

Ví dụ:

```text
Item A – Required Quantity: 1,000

Supplier A: 600
Supplier B: 400
```

Không triển khai UI chia số lượng trong MVP.

Tuy nhiên, kiến trúc Award Allocation phải có khả năng mở rộng mà không cần thiết kế lại toàn bộ database.

---

## 8. Supplier Recommendation Engine

Xây dựng hoặc mở rộng Recommendation Engine tại Backend.

Recommendation phải có khả năng giải trình rõ ràng, không phụ thuộc vào AI hoặc kết quả ngẫu nhiên.

### 8.1. RFQ Cost-Based Recommendation

Đối với RFQ tập trung vào giá, sử dụng Evaluated Total Cost thay vì chỉ so sánh Unit Price.

```text
Evaluated Total Cost =
    Final Negotiated Item Amount
  + Applicable Shipping Cost
  + Additional Charges
  + Non-Recoverable Tax
  - Applicable Discount
```

Tính toán dựa trên:

- Final Accepted Quotation.
- Required Quantity.
- UOM.
- Delivery Location.
- Shipping Cost.
- Currency.
- Exchange Rate.
- Tax.
- Discount.
- Additional Charges.

Không sử dụng giá ban đầu nếu đã có giá cuối cùng được chấp nhận.

### 8.2. Recommendation per Item

Mỗi Item cần trả về:

- Recommended Supplier.
- Recommended Quotation.
- Recommended Quotation Line.
- Final Unit Price.
- Final Shipping Cost.
- Evaluated Total Cost.
- Price Rank.
- Price Difference.
- Price Difference Percentage.
- Lead Time.
- Eligibility Status.
- Recommendation Reasons.
- Alternative Suppliers.

Nếu Supplier có điều kiện chiết khấu theo toàn bộ đơn hàng hoặc chi phí vận chuyển theo tổng đơn, phải tính lại chi phí khi thay đổi allocation.

Không mặc định tổng giá thấp nhất của từng Item luôn là phương án mua hàng tối ưu nhất.

### 8.3. Single Supplier Recommendation

Xác định Supplier đủ khả năng cung ứng toàn bộ RFQ Items.

Tính tổng chi phí của từng Supplier trên cùng phạm vi mua hàng.

Xếp hạng theo:

- Total Evaluated Cost.
- Item Coverage.
- Mandatory Compliance.
- Lead Time.
- Commercial Conditions.

Không đưa Supplier thiếu Item vào bảng xếp hạng Single Supplier hợp lệ.

### 8.4. Tie-Breaking Rules

Khi nhiều Supplier có cùng giá hoặc cùng điểm đánh giá:

- Áp dụng các tiêu chí ưu tiên đã được cấu hình trước.
- Lead Time.
- Payment Terms.
- Delivery Terms.
- Quotation Validity.
- Supplier Performance nếu có dữ liệu hợp lệ.

Nếu vẫn không xác định được Supplier tốt nhất, hiển thị Tied Suppliers để Buyer quyết định.

Không tự động chọn Supplier chỉ dựa trên thứ tự ID hoặc thứ tự dữ liệu trả về.

### 8.5. Recommendation Explainability

Hiển thị lý do đề xuất rõ ràng.

Ví dụ:

- Lowest evaluated total cost.
- Meets all mandatory requirements.
- Provides full item coverage.
- Shorter lead time.
- Lower shipping cost.
- Highest weighted evaluation score.

Cho phép Buyer xem chênh lệch giữa Supplier được đề xuất và các Supplier còn lại.

---

## 9. Supplier Evaluation & Weighted Scoring

Review và hoàn thiện Evaluation Module hiện tại.

Hỗ trợ các Evaluation Criteria đã có trong Backend, bao gồm:

- Price.
- Technical Compliance.
- Lead Time.
- Reliability.
- Technical RFP.

Không hardcode danh sách criteria tại nhiều nơi.

### Evaluation Rules

- Tổng trọng số phải bằng 100%.
- Điểm đánh giá nằm trong khoảng 0–100.
- Không cho phép lưu criteria không hợp lệ.
- Không tính weighted ranking chính thức nếu chưa chấm đầy đủ các criteria bắt buộc.
- Chỉ đánh giá quotation hợp lệ.
- Mandatory Compliance phải được xử lý như eligibility gate.
- Supplier không đạt yêu cầu bắt buộc không được Award chỉ vì có tổng điểm cao.

Công thức:

```text
Weighted Total =
SUM(Criterion Score × Criterion Weight / 100)
```

### Automatic Price Score

```text
Price Score =
Lowest Eligible Evaluated Cost
/ Supplier Evaluated Cost
× 100
```

Chỉ áp dụng khi các quotation có phạm vi so sánh tương đương và giá trị hợp lệ.

Xử lý riêng trường hợp giá bằng 0 hoặc dữ liệu không đủ điều kiện tính toán.

Price Score nên được hệ thống tính tự động.

Nếu cho phép Buyer override, phải lưu:

- Original Score.
- Adjusted Score.
- Adjustment Reason.
- Adjusted By.
- Adjusted At.

### Evaluation Scope

Phân biệt rõ:

- Event-Level Evaluation.
- Supplier-Level Evaluation.
- Item-Level Evaluation.

Không sử dụng điểm đánh giá tổng thể của Supplier để khẳng định Supplier tốt nhất cho mọi Item nếu chưa có dữ liệu đánh giá theo Item.

### RFQ Legacy Compatibility

Đối với RFQ cũ đã Sent nhưng chưa có Evaluation Criteria:

- Cho phép sử dụng Price-Based Fallback.
- Ghi nhận recommendation method là `PRICE_FALLBACK`.
- Không tạo Weighted Evaluation giả.
- Không tự động sửa hoặc tạo criteria sau khi Buyer đã xem báo giá.

Đối với RFP:

- Yêu cầu hoàn thành Evaluation theo criteria đã được xác định.
- Chặn Approve nếu chưa đáp ứng yêu cầu đánh giá.
- Trường hợp RFP cũ thiếu criteria phải có cơ chế xử lý ngoại lệ được kiểm soát.

Giữ nguyên guard bảo vệ Evaluation Criteria hiện tại nếu không có yêu cầu nghiệp vụ được xác nhận để thay đổi.

---

## 10. Award Management Workspace – UI/UX

Refactor tab Award hiện tại thành Award Management Workspace chuyên nghiệp.

Không tạo một page có layout khác biệt với design system PMS.

Tái sử dụng:

- Workspace Layout.
- EnterpriseTable.
- Summary Cards.
- Status Badge.
- Drawer.
- Modal.
- Filter.
- Dropdown.
- Segmented Control.
- Sticky Header.
- Existing Typography và Theme Tokens.

### 10.1. RFQ Header & Progress Stepper

Bổ sung progress stepper tại RFQ Detail Page:

```text
Open Quotations
      →
Negotiation
      →
Evaluation
      →
Supplier Selection
      →
Award Approval
      →
Purchase Orders
      →
Closed
```

Hiển thị:

- Current Stage.
- Completed Stages.
- Pending Stages.
- Blocking Issues.
- Next Best Action.

Stepper phải được suy ra từ dữ liệu nghiệp vụ thực tế.

Không hardcode trạng thái hiển thị độc lập với Backend.

### 10.2. Award Summary

Hiển thị các Summary Cards:

- Estimated Procurement Amount.
- Total Award Amount.
- Budget Variance.
- Budget Savings.
- Negotiation Savings.
- Total RFQ Items.
- Awarded Items.
- Unallocated Items.
- Eligible Suppliers.
- Selected Suppliers.
- Expected Purchase Orders.
- Award Coverage.

Các giá trị phải cập nhật khi Buyer thay đổi phương án Award.

Phân biệt rõ ngân sách được phê duyệt và giá trị dự kiến của RFQ.

Không mặc định `event.totalAmount` là ngân sách đã được phê duyệt nếu business model không xác định như vậy.

### 10.3. Award Strategy Selector

Hiển thị các lựa chọn:

- Single Supplier Award.
- Best Price per Item.
- Manual Selection.

Mỗi phương án cần có mô tả ngắn gọn và tổng giá trị dự kiến nếu đã có đủ dữ liệu.

Khi chuyển phương án:

- Không làm mất dữ liệu đã lưu mà không có cảnh báo.
- Nếu có thay đổi chưa lưu, hiển thị confirmation phù hợp.
- Tính lại allocation và Award Summary.

### 10.4. Supplier Comparison Matrix

Thiết kế bảng so sánh Item × Supplier.

Sử dụng Grouped Column Header.

Ví dụ:

| Item | Qty | Supplier A | Supplier B | Supplier C | Selected Supplier |
|---|---:|---:|---:|---:|---|
| Item A | 100 | 10,000 | 12,000 | 11,000 | Supplier A |
| Item B | 200 | 25,000 | 20,000 | 22,000 | Supplier B |
| Item C | 300 | 18,000 | 19,000 | 15,000 | Supplier C |

Mỗi Supplier Group có thể hiển thị:

- Original Item Price.
- Negotiated Item Price.
- Item Price Difference.
- Original Shipping Price.
- Negotiated Shipping Price.
- Shipping Price Difference.
- Evaluated Total.
- Lead Time.
- Price Rank.
- Evaluation Score.
- Eligibility.
- Selection Action.

Không bắt buộc hiển thị toàn bộ cột mặc định nếu làm bảng quá rộng.

Cho phép Buyer:

- Expand/Collapse Supplier Group.
- Show/Hide Columns.
- Compare Selected Suppliers.
- Filter Eligible Suppliers.
- Filter Selected Suppliers.
- Filter Unallocated Items.
- Filter Non-Recommended Selections.
- Search Item.
- Search Supplier.
- View Quotation Detail.
- View Negotiation History.

### 10.5. Multiple Delivery Locations

Đối với Item có nhiều Delivery Locations:

- Hiển thị expandable rows hoặc detail drawer.
- Phân biệt rõ từng địa điểm giao hàng.
- Hiển thị số lượng giao tại từng địa điểm.
- Hiển thị giá vận chuyển ban đầu và giá sau đàm phán.
- Hiển thị tổng giá trị theo địa điểm.
- Hiển thị Delivery Terms tương ứng.

Không làm mất mối liên hệ giữa Item, Supplier và Delivery Location khi Buyer lựa chọn Supplier.

### 10.6. Selection States

Phân biệt rõ các trạng thái trên bảng:

- Recommended.
- Selected.
- Lowest Price.
- Highest Score.
- Eligible.
- Ineligible.
- Missing Quotation.
- Pending Requirements.
- Expired Quotation.
- Pending Terms.
- Not Selected.

Recommended và Selected là hai trạng thái độc lập.

Supplier được hệ thống đề xuất chưa đồng nghĩa với Supplier đã được Buyer lựa chọn.

### 10.7. Award Allocation Table

Bổ sung một bảng tổng hợp kết quả lựa chọn cuối cùng.

Các cột:

- Item Code.
- Item Name.
- Required Quantity.
- Awarded Quantity.
- UOM.
- Selected Supplier.
- Quotation Reference.
- Final Unit Price.
- Final Shipping Cost.
- Tax.
- Discount.
- Total Award Amount.
- Recommendation Rank.
- Selection Reason.
- Validation Status.
- Action.

Cho phép chỉnh sửa Supplier trực tiếp trên từng dòng khi Award còn Draft.

### 10.8. Award Scenario Comparison

So sánh tối thiểu các phương án:

- Best Single Supplier.
- Best Price per Item.
- Current Buyer Selection.

Hiển thị:

- Total Item Amount.
- Total Shipping Cost.
- Additional Charges.
- Tax.
- Discount.
- Total Award Amount.
- Number of Suppliers.
- Expected Purchase Orders.
- Budget Variance.
- Savings.
- Delivery Lead Time nếu có thể so sánh hợp lệ.

Cho phép Buyer Apply Scenario.

Phải tính lại các chi phí phụ thuộc vào việc gom hoặc tách đơn hàng.

Nếu chưa có đủ dữ liệu để tối ưu toàn bộ phương án, ghi rõ đây là recommendation theo từng Item, không khẳng định là global optimal solution.

### 10.9. UI Performance

Đảm bảo trải nghiệm tốt với RFQ có nhiều Items và nhiều Suppliers.

- Sticky Table Header.
- Fixed Item Columns.
- Fixed Selection Column khi phù hợp.
- Horizontal Scroll.
- Internal Vertical Scroll.
- Giữ nguyên Pagination khi cuộn.
- Virtualized Table khi cần.
- Lazy-loaded Panels.
- Memoized Columns.
- Memoized Derived Data.
- Tránh render lại toàn bộ bảng khi thay đổi một Item.
- Không gọi lại toàn bộ API không cần thiết khi chuyển tab.
- Tận dụng RTK Query Cache và Tag Invalidation.
- Không tạo một lượng lớn Form Instance hoặc Select Component hoạt động đồng thời nếu ảnh hưởng hiệu năng.
- Giữ lại filter, scroll position và selection khi chuyển tab.

---

## 11. Award Validation & Approval

### 11.1. Save Award Draft

Cho phép Buyer lưu kết quả lựa chọn chưa hoàn chỉnh.

Draft có thể chứa:

- Items chưa được phân bổ.
- Supplier đã được lựa chọn.
- Selection Reason.
- Recommendation Reference.
- Validation Warnings.
- Pending Commercial Conditions.

Khi quay lại màn hình, phải khôi phục đầy đủ lựa chọn đã lưu.

Không tự động ghi đè lựa chọn thủ công bằng recommendation mới.

### 11.2. Award Validation

Trước khi Approve, Backend phải kiểm tra:

- RFQ ở trạng thái cho phép Award.
- Quotation đã được mở.
- Tất cả RFQ Items đã được phân bổ đầy đủ.
- Không có Item bị Award vượt số lượng.
- Supplier đủ điều kiện.
- Quotation còn hiệu lực.
- Quotation Revision hợp lệ.
- Mandatory Requirements đã hoàn thành.
- Payment Terms đã được chốt nếu bắt buộc.
- Delivery Terms đã được chốt nếu bắt buộc.
- Không còn Term Revision pending gây blocking.
- Evaluation đã hoàn thành nếu bắt buộc.
- Currency và Exchange Rate hợp lệ.
- Tổng Award Amount được tính chính xác.
- Budget validation tuân thủ nghiệp vụ hiện tại.
- Không có Approved Award xung đột.

Trả về validation result có cấu trúc:

```typescript
interface AwardValidationResult {
  isValid: boolean;
  blockingIssues: AwardValidationIssue[];
  warnings: AwardValidationIssue[];
}
```

Mỗi issue cần có code, message, severity và reference đến Item hoặc Supplier liên quan nếu có.

### 11.3. Override Recommendation

Nếu Buyer lựa chọn Supplier không phải recommendation:

- Hiển thị Supplier được đề xuất.
- Hiển thị Supplier được chọn.
- Hiển thị chênh lệch giá.
- Hiển thị chênh lệch điểm.
- Yêu cầu Selection Reason.
- Lưu Audit Trail.

Các lý do có thể bao gồm:

- Better Product Quality.
- Better Delivery Lead Time.
- Better Payment Terms.
- Supplier Reliability.
- Production Capacity.
- Existing Supplier Relationship.
- Consolidated Delivery.
- Other.

Nếu chọn Other, yêu cầu nhập nội dung giải thích.

Không cho phép override Mandatory Eligibility hoặc các Blocking Issues bằng lý do thông thường.

### 11.4. Review & Approve Modal

Trước khi Approve, hiển thị modal review:

- RFQ Reference.
- Award Strategy.
- Total RFQ Items.
- Awarded Items.
- Selected Suppliers.
- Estimated Procurement Amount.
- Total Award Amount.
- Budget Variance.
- Negotiation Savings.
- Selection Savings.
- Supplier Allocation Summary.
- Payment Terms.
- Delivery Terms.
- Validation Results.
- Expected Purchase Orders.

Hiển thị rõ cảnh báo rằng sau khi Approve, kết quả Award và quotation snapshot sẽ bị khóa.

Chỉ enable Confirm & Approve khi không còn Blocking Issues.

---

## 12. Award Snapshot & Data Integrity

Khi lưu Draft, lưu reference và version của quotation được sử dụng.

Khi Approve, tạo hoặc khóa immutable Award Snapshot.

Snapshot bao gồm:

- RFQ Item Reference.
- Supplier Reference.
- Quotation Reference.
- Quotation Line Reference.
- Quotation Revision.
- Awarded Quantity.
- UOM.
- Final Unit Price.
- Final Shipping Cost.
- Delivery Location.
- Tax.
- Discount.
- Additional Charges.
- Currency.
- Exchange Rate.
- Payment Terms.
- Delivery Terms.
- Lead Time.
- Evaluation Result.
- Recommendation Method.
- Selection Reason.
- Total Award Amount.
- Approved By.
- Approved At.

Nếu quotation thay đổi sau khi lưu Draft:

- Đánh dấu Award Draft là stale.
- Hiển thị Quotation Updated Warning.
- Hiển thị các giá trị đã thay đổi.
- Yêu cầu Buyer review và cập nhật.
- Không cho Approve bằng dữ liệu cũ.

Sau khi Approve:

- Không chỉnh sửa trực tiếp allocation.
- Không chỉnh sửa trực tiếp price snapshot.
- Không thay đổi Supplier trực tiếp.
- Không để PO sử dụng giá mới từ quotation thay vì Approved Snapshot.

Nếu cần thay đổi Award đã duyệt, phải sử dụng quy trình cancellation hoặc amendment phù hợp với nghiệp vụ hiện có.

---

## 13. Award Data Model

Review entity Award và Award Allocation hiện tại trước khi thêm field hoặc bảng mới.

Ưu tiên mở rộng data model hiện có.

Quan hệ nghiệp vụ:

```text
Sourcing Event
    └── Sourcing Award
            ├── Award Allocation – Item A – Supplier 01
            ├── Award Allocation – Item B – Supplier 02
            ├── Award Allocation – Item C – Supplier 01
            └── Award Allocation – Item D – Supplier 03
```

Award Header quản lý:

- Sourcing Event.
- Award Strategy.
- Recommendation Method.
- Award Status.
- Award Revision.
- Total Award Amount.
- Currency.
- Created By.
- Created At.
- Updated By.
- Updated At.
- Approved By.
- Approved At.

Award Allocation quản lý:

- Award ID.
- RFQ Item ID.
- Supplier ID.
- Quotation ID.
- Quotation Line ID.
- Quotation Revision ID.
- Awarded Quantity.
- Price Snapshot.
- Delivery Allocation.
- Selection Reason.
- Evaluation Reference.
- Purchase Order Reference hoặc mapping phù hợp.

### Proposed Enums

```typescript
enum AwardStrategy {
  SINGLE_SUPPLIER = 'single_supplier',
  ITEM_LEVEL = 'item_level',
  QUANTITY_SPLIT = 'quantity_split',
}

enum AwardRecommendationMethod {
  LOWEST_EVALUATED_COST = 'lowest_evaluated_cost',
  WEIGHTED_SCORE = 'weighted_score',
  PRICE_FALLBACK = 'price_fallback',
  MANUAL = 'manual',
}
```

Các Enum trên là định hướng thiết kế.

Nếu hệ thống đã có Enum hoặc model tương đương, ưu tiên tái sử dụng và mở rộng thay vì tạo trùng.

Phân biệt Award Strategy và Recommendation Method.

Manual Selection không phải một cấu trúc Award Allocation riêng biệt.

---

## 14. Multi-Supplier Purchase Order Generation

Sau khi Award được Approved, cho phép Buyer tạo Purchase Orders.

Backend phải tạo PO từ Approved Award Allocations.

Ví dụ:

```text
RFQ-001
    Item A → Supplier 01
    Item B → Supplier 02
    Item C → Supplier 01
    Item D → Supplier 03

Purchase Order 001 – Supplier 01
    Item A
    Item C

Purchase Order 002 – Supplier 02
    Item B

Purchase Order 003 – Supplier 03
    Item D
```

### PO Grouping Rules

Nhóm Award Allocations dựa trên:

- Supplier.
- Buying Legal Entity.
- Currency.
- Payment Terms.
- Delivery Terms.
- Các điều kiện tương thích theo PO business model hiện tại.

Không mặc định một Supplier luôn tương ứng với đúng một PO.

Nếu các điều kiện mua hàng không tương thích, cho phép tách thành nhiều PO cho cùng Supplier.

### PO Generation Requirements

- Sử dụng Approved Award Snapshot.
- Giữ nguyên giá đã được duyệt.
- Giữ nguyên số lượng đã Award.
- Giữ nguyên Delivery Locations.
- Giữ nguyên Payment Terms và Delivery Terms.
- Giữ liên kết PR → RFQ → Quotation → Award → PO.
- Tái sử dụng PO creation service hiện tại.
- Tuân thủ Budget Reservation và Budget Commitment hiện có.
- Không ghi nhận ngân sách trùng lặp.
- Không tạo PO trùng.
- Hỗ trợ idempotency.
- Hỗ trợ retry khi tạo PO thất bại.
- Đảm bảo transaction consistency.

Nếu một phần PO đã được tạo thành công, lần retry tiếp theo chỉ được tạo phần còn thiếu.

Không tạo lại PO đã tồn tại.

### Purchase Order Preview

Trước khi Generate PO, hiển thị:

- Supplier.
- Expected PO.
- Number of Items.
- Total Quantity.
- Total Item Amount.
- Total Shipping Cost.
- Tax.
- Total PO Amount.
- Currency.
- Payment Terms.
- Delivery Terms.
- Delivery Locations.

Sau khi tạo PO thành công, hiển thị PO Number và cho phép điều hướng đến PO Detail.

---

## 15. RFQ Lifecycle & Closure

Phân biệt rõ ba nhóm trạng thái nghiệp vụ.

### RFQ Lifecycle

- Draft.
- Sent.
- Closed.
- Cancelled.

### Award Lifecycle

- Not Started.
- Draft.
- Approved.
- Cancelled.

### PO Generation Status

- Not Generated.
- Partially Generated.
- Generated.
- Failed.

Review Enum hiện tại trước khi mở rộng.

Không thêm quá nhiều RFQ Status nếu có thể suy ra từ Award và PO Generation.

Các stage như Negotiation, Evaluation và Supplier Selection có thể được tính từ trạng thái nghiệp vụ thực tế.

### RFQ Closure Conditions

Chỉ cho phép Close RFQ khi:

- Award đã Approved.
- Tất cả RFQ Items đã được phân bổ đầy đủ.
- Tất cả Award Allocations đã được chuyển thành PO hợp lệ.
- Không còn PO Generation Failed.
- Không còn Blocking Issues.
- Không còn Award Allocation chưa được xử lý.

Không yêu cầu PO phải hoàn thành giao hàng hoặc thanh toán mới được đóng RFQ.

Khi Close RFQ:

- Lưu Closed By.
- Lưu Closed At.
- Lưu Award Reference.
- Lưu liên kết Purchase Orders.
- Khóa các thao tác thay đổi RFQ không còn phù hợp.
- Không cho Supplier tiếp tục gửi hoặc chỉnh sửa quotation.
- Không cho Buyer tiếp tục đàm phán.
- Cho phép xem toàn bộ lịch sử nghiệp vụ.

Không tự động đánh dấu các RFQ cũ là Closed nếu chưa xác minh đầy đủ điều kiện.

---

## 16. Next Best Action

Xây dựng Next Best Action dựa trên trạng thái thực tế.

| Business State | Next Action |
|---|---|
| Quotations chưa được mở | Open Quotations |
| Không có quotation | Extend hoặc Cancel RFQ |
| Chỉ có một Supplier hợp lệ | Review Single Offer |
| Có nhiều quotation | Compare Quotations |
| Negotiation đang pending | Continue Negotiation |
| Quotation chưa được chốt | Finalize Quotation |
| RFQ chưa có criteria | Price-Based Evaluation |
| RFP thiếu criteria | Resolve Evaluation Setup |
| Evaluation chưa hoàn thành | Complete Evaluation |
| Supplier hòa giá hoặc điểm | Review Tied Suppliers |
| Thiếu Exchange Rate | Resolve Currency Comparison |
| Supplier thiếu Item Coverage | Select Multiple Suppliers |
| Chưa có Award | Create Award |
| Đã có Award Draft | Continue Award |
| Có Item chưa được phân bổ | Complete Allocation |
| Quotation đã thay đổi | Refresh Award |
| Terms đang pending | Finalize Terms |
| Award hợp lệ | Review & Approve |
| Award đã Approved | Generate Purchase Orders |
| PO tạo chưa đầy đủ | Complete PO Generation |
| Tất cả PO đã tạo | Close RFQ |
| RFQ đã Closed | View Award & Purchase Orders |

Xác định thứ tự ưu tiên cho Blocking Issues khi nhiều điều kiện xảy ra đồng thời.

Ví dụ Award đã có Draft nhưng quotation đã thay đổi thì Next Best Action phải ưu tiên Refresh Award thay vì Approve.

---

## 17. Procurement Savings & Financial Calculation

Phân biệt rõ các loại Savings.

### Budget Savings

```text
Approved Budget Baseline - Total Award Amount
```

Chỉ tính khi có budget baseline hợp lệ và cùng phạm vi so sánh.

### Estimated Cost Variance

```text
Estimated Procurement Amount - Total Award Amount
```

### Negotiation Savings

```text
Original Quotation Cost - Final Negotiated Cost
```

Tính trên cùng Supplier, Item, Quantity và Delivery Scope.

### Supplier Selection Savings

```text
Reference Award Scenario Cost - Selected Award Scenario Cost
```

### Award Premium

```text
Selected Award Cost - Lowest Valid Comparable Award Cost
```

### Savings Percentage

```text
Savings Amount / Reference Amount × 100
```

Xử lý trường hợp reference amount bằng 0 hoặc không tồn tại.

Không cộng Budget Savings, Negotiation Savings và Supplier Selection Savings thành một Total Savings nếu các giá trị có phạm vi trùng lặp.

Tất cả phép tính tài chính phải tuân thủ precision, decimal và rounding convention hiện tại của Backend.

---

## 18. API & Frontend Integration

Review các endpoint hiện có trước khi bổ sung endpoint mới.

Các capability cần hỗ trợ:

```http
GET  /sourcing-events/:id/evaluation-criteria

PUT  /sourcing-events/:id/evaluation-criteria

PUT  /sourcing-events/:id/quotations/:quotationId/evaluation-scores

GET  /sourcing-events/:id/evaluation-results

GET  /sourcing-events/:id/award-recommendations

POST /sourcing-events/:id/award-scenarios/preview

GET  /sourcing-events/:id/award

PUT  /sourcing-events/:id/award

POST /sourcing-events/:id/award/validate

POST /sourcing-events/:id/award/approve

POST /sourcing-events/:id/award/generate-purchase-orders

POST /sourcing-events/:id/close
```

Danh sách endpoint trên là đề xuất capability, không bắt buộc tạo mới nếu đã có endpoint tương đương.

### Frontend API Integration

- Bổ sung RTK Query endpoints còn thiếu.
- Bổ sung request/response types.
- Bổ sung Evaluation Scores.
- Bổ sung Award Allocation Types.
- Bổ sung Recommendation Types.
- Bổ sung Scenario Comparison Types.
- Bổ sung Validation Result Types.
- Bổ sung Purchase Order Preview Types.
- Bổ sung RFQ Progress Types.
- Sử dụng Cache Tag và Invalidation phù hợp.
- Không gọi API lặp lại không cần thiết.

### Suggested Components

Review và tái sử dụng component hiện tại trước khi tạo mới.

- `SourcingProgressStepper`
- `SourcingNextBestAction`
- `SourcingAwardPanel`
- `AwardStrategySelector`
- `AwardSummary`
- `AwardComparisonMatrix`
- `AwardAllocationTable`
- `AwardScenarioComparison`
- `SupplierEvaluationMatrix`
- `AwardValidationPanel`
- `AwardApprovalModal`
- `AwardPurchaseOrderPreview`
- `AwardQuotationSnapshotDrawer`

Tách component theo trách nhiệm rõ ràng.

Không đưa toàn bộ business logic vào một page component lớn.

---

## 19. Audit Trail & Traceability

Ghi nhận các sự kiện nghiệp vụ:

- Quotation Finalized.
- Recommendation Generated.
- Award Strategy Changed.
- Supplier Selected.
- Supplier Selection Changed.
- Recommendation Overridden.
- Selection Reason Updated.
- Award Draft Saved.
- Award Validated.
- Award Approved.
- Purchase Order Generated.
- Purchase Order Generation Failed.
- RFQ Closed.

Mỗi audit record cần ghi nhận:

- Tenant.
- RFQ.
- Award.
- Item nếu có.
- Supplier nếu có.
- Action.
- Previous Value.
- New Value.
- Performed By.
- Performed At.
- Reason.

Tái sử dụng Audit Mechanism hiện tại.

Đảm bảo có thể truy xuất toàn bộ lịch sử từ PR đến PO.

---

## 20. Security, Concurrency & Data Consistency

- Validate tenant isolation tại Backend.
- Không tin tưởng Supplier ID, Item ID, Quotation ID hoặc Award Amount do Frontend gửi lên.
- Kiểm tra tất cả reference thuộc đúng RFQ và tenant.
- Backend tự tính lại Award Amount.
- Sử dụng version hoặc optimistic locking phù hợp để tránh ghi đè Award Draft giữa nhiều phiên làm việc.
- Ngăn concurrent approval tạo nhiều Approved Award xung đột.
- Ngăn duplicate PO generation.
- Kiểm tra quotation revision tại thời điểm Approve.
- Đảm bảo transaction consistency khi Approve và Generate PO.
- Không sửa trực tiếp Budget Ledger hoặc bypass cơ chế immutable ledger hiện tại.
- Sử dụng database migration tương thích với dữ liệu hiện có.
- Không xóa dữ liệu nghiệp vụ để xử lý migration conflict.

---

## 21. Implementation Scope

### Phase 1 – Core RFQ Award Management

Ưu tiên hoàn thiện toàn bộ luồng RFQ end-to-end:

- Final Accepted Quotation.
- Supplier Eligibility.
- Cost-Based Recommendation.
- Single Supplier Award.
- Item-Level Award.
- Manual Supplier Selection.
- Award Scenario Comparison.
- Award Draft.
- Award Validation.
- Award Approval.
- Award Snapshot.
- Multi-Supplier PO Generation.
- RFQ Closure.
- Next Best Action.
- Audit Trail.
- UI/UX và Performance Optimization.

### Phase 2 – Advanced Evaluation & Award

- Hoàn thiện Weighted Evaluation Matrix.
- Item-Level Technical Evaluation.
- Advanced Commercial Evaluation.
- Quantity Split Award.
- Advanced Logistics Optimization.
- Supplier Award Notification.
- Supplier Unsuccessful Notification.
- Approval Workflow Integration.

Nếu hệ thống đang sử dụng RFP trong production, các capability Evaluation bắt buộc phải được hoàn thiện ngay trong Phase 1 để không làm suy giảm nghiệp vụ hiện tại.

### Phase 3 – Procurement Intelligence

- Historical Supplier Performance.
- Supplier Risk Analysis.
- Advanced Procurement Savings Analytics.
- AI-Assisted Supplier Recommendation.
- Multi-RFQ Procurement Optimization.

AI chỉ hỗ trợ phân tích và giải trình, không tự động Approve Award hoặc thay thế deterministic business validation.

---

## 22. Expected Final Result

Sau khi hoàn thành, Buyer có thể thực hiện toàn bộ nghiệp vụ trên PMS:

1. Mở báo giá từ nhiều nhà cung cấp.
2. So sánh giá Item và giá vận chuyển.
3. Xem lịch sử đàm phán.
4. Xác định báo giá cuối cùng.
5. Kiểm tra điều kiện hợp lệ của từng Supplier.
6. Xem recommendation của hệ thống.
7. So sánh phương án một Supplier và nhiều Suppliers.
8. Lựa chọn một Supplier thắng toàn bộ RFQ hoặc lựa chọn Supplier theo từng Item.
9. Điều chỉnh recommendation nếu cần.
10. Xem tổng giá trị Award và Savings.
11. Lưu Award Draft.
12. Review và Approve Award.
13. Tạo một hoặc nhiều Purchase Orders.
14. Đóng RFQ.
15. Truy xuất toàn bộ lịch sử và dữ liệu liên quan.

## 23. Execution Instructions

Trước khi triển khai:

- Review source code hiện tại.
- Xác định các chức năng có thể tái sử dụng.
- Xác định business gaps.
- Xác định các dependency và ảnh hưởng đến module hiện tại.
- Lập implementation plan theo thứ tự phụ thuộc.
- Xác định database changes cần thiết.
- Xác định API contract.
- Xác định Frontend components cần refactor.

Sau đó triển khai lần lượt theo từng module, đảm bảo Frontend và Backend đồng bộ.

Không chỉ tạo UI demo, mock data hoặc placeholder.

Không chỉ dừng lại ở việc đưa ra đề xuất.

Phải triển khai nghiệp vụ thực tế, kết nối API, lưu dữ liệu, xử lý validation, đảm bảo data consistency và hoàn thiện toàn bộ luồng từ RFQ đến Purchase Order.

Kết quả cuối cùng phải đáp ứng tiêu chuẩn Enterprise Procurement System, có khả năng mở rộng, dễ bảo trì và không phá vỡ các nghiệp vụ PMS đang hoạt động.