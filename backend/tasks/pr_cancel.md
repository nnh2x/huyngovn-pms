
# Implement Purchase Requisition Cancellation (Cancel PR)

## 1. Objective

Review và triển khai nghiệp vụ Cancel Purchase Requisition (PR) trong dự án PMS, đảm bảo việc hủy nhu cầu mua hàng được xử lý đồng bộ với Budget, RFQ, Approval Workflow, Notification và Audit Trail.

## 2. Cancellation Eligibility

Kiểm tra điều kiện hủy PR dựa trên trạng thái và các chứng từ liên quan.

- **Draft:** Cho phép hủy trực tiếp.
- **Pending Approval:** Kết thúc yêu cầu phê duyệt đang hoạt động khi hủy thành công.
- **Approved:** Cho phép hủy và giải phóng ngân sách đủ điều kiện.
- **RFQ Created:** Kiểm tra và xử lý các RFQ liên quan trước khi hủy.
- **PO Created:** Không cho phép hủy trực tiếp nếu PO còn hiệu lực.
- **Completed:** Không cho phép hủy toàn bộ nhu cầu mua hàng đã hoàn thành.
- **Cancelled:** Không cho phép thực hiện hủy lần nữa.

Mapping các điều kiện trên với status enum và business rules thực tế của dự án.

## 3. Cancellation Scope

Hỗ trợ hai phạm vi hủy:

### Full Cancellation

- Hủy toàn bộ nhu cầu mua hàng đủ điều kiện của PR.
- Giải phóng toàn bộ ngân sách còn được giữ cho nhu cầu đã hủy.
- Chuyển PR sang Cancelled nếu không còn nghĩa vụ mua hàng liên quan.

### Partial Cancellation

- Hủy theo từng PR Item hoặc số lượng còn lại nếu data model hỗ trợ.
- Không ảnh hưởng các Item khác.
- Không ảnh hưởng số lượng đã mua hoặc đã nhận hàng.
- Giải phóng ngân sách tương ứng với phần bị hủy.
- Tính toán lại trạng thái PR Header và PR Item.

## 4. Related RFQ Handling

Kiểm tra toàn bộ RFQ đang sử dụng PR Item cần hủy.

### RFQ chưa gửi Supplier

- Hoàn tác PR Item Allocation liên quan.
- Cập nhật phạm vi RFQ.
- Không ảnh hưởng các PR khác trong cùng RFQ.
- Nếu RFQ không còn Item hợp lệ, thực hiện hủy RFQ.

### RFQ đã gửi Supplier

- Không tự động xóa hoặc thay đổi Item trên RFQ đã phát hành.
- Sử dụng RFQ Amendment/Revision nếu hệ thống hỗ trợ.
- Xử lý hiệu lực của báo giá và kết quả đàm phán bị ảnh hưởng.
- Thông báo cho tất cả Supplier liên quan về thay đổi phạm vi RFQ.

Nếu hệ thống chưa hỗ trợ RFQ Amendment, yêu cầu Buyer thực hiện Cancel RFQ trước khi tiếp tục Cancel PR.

### RFQ đã phát sinh Award hoặc PO

- Kiểm tra nghĩa vụ mua hàng liên quan.
- Chặn Cancel PR nếu còn Award hoặc PO không thể hoàn tác.
- Hiển thị danh sách chứng từ và hành động cần thực hiện.
- Không tự động cascade cancel PO.

## 5. PR Quantity Management

Quản lý chính xác các giá trị:

- Requested Quantity.
- Allocated Quantity.
- Ordered Quantity.
- Received Quantity.
- Cancelled Quantity.
- Available Quantity.

Sau khi hủy:

- Ghi nhận Cancelled Quantity.
- Hoàn tác allocation liên quan nếu đủ điều kiện.
- Không đưa số lượng đã hủy trở lại danh sách có thể tạo RFQ.
- Không cho phép tạo RFQ hoặc PO từ phần nhu cầu đã hủy.
- Không ảnh hưởng allocation của PR khác.

## 6. Budget Release & Reversal

Review toàn bộ Budget Lifecycle trước khi triển khai.

Khi Cancel PR thành công:

- Giải phóng Reserved Budget tương ứng với nhu cầu mua hàng đã hủy.
- Hoàn tác các khoản Reservation liên quan đến RFQ nếu có.
- Hoàn trả ngân sách về Available Budget khi không còn nghĩa vụ sử dụng.
- Giữ nguyên ngân sách dành cho các Item hoặc Quantity còn hiệu lực.
- Không giải phóng Committed Budget hoặc Actual Spending nếu chưa có nghiệp vụ hoàn tác hợp lệ.
- Không giải phóng ngân sách nhiều lần.

### Immutable Budget Ledger

- Không UPDATE hoặc DELETE ledger entry hiện tại.
- Không bypass database trigger bảo vệ Budget Ledger.
- Tạo Reversal Entry hoặc Compensating Entry.
- Tham chiếu Original Transaction, PR, PR Item và Cancellation Request.
- Đảm bảo đúng Tenant, Cost Center, Budget Line, Fiscal Period, Budget Period và Currency.
- Xử lý kỳ ngân sách đã đóng theo quy tắc Finance hiện tại.
- Tái sử dụng Budget Service hiện tại.
- Đảm bảo Budget Balance và Budget Ledger nhất quán.

## 7. Cancellation Approval Workflow

Tích hợp với Approval Workflow hiện tại.

Nếu PR Cancellation yêu cầu phê duyệt:

- Tạo Cancellation Request.
- Hiển thị trạng thái Pending Cancellation Approval.
- Chưa giải phóng ngân sách khi chưa được phê duyệt.
- Ngăn tạo thêm RFQ hoặc PO có xung đột với yêu cầu hủy.
- Approve: kiểm tra lại điều kiện và thực hiện hủy.
- Reject: giữ nguyên PR và khôi phục khả năng thao tác hợp lệ.
- Withdraw: hủy yêu cầu phê duyệt hủy.

Nếu không yêu cầu phê duyệt, thực hiện hủy trực tiếp theo business rules.

Không xây dựng thêm hệ thống Approval hoặc Permission mới ngoài phạm vi yêu cầu.

## 8. Cancellation Reason

Yêu cầu người dùng khai báo lý do hủy.

Các nhóm lý do đề xuất:

- Demand Cancelled – Không còn nhu cầu mua hàng.
- Purchasing Plan Changed – Thay đổi kế hoạch mua hàng.
- Duplicate Request – Yêu cầu mua hàng bị trùng.
- Incorrect Information – Sai thông tin.
- Budget Adjustment – Điều chỉnh ngân sách.
- Scope Changed – Thay đổi phạm vi mua hàng.
- Other – Lý do khác.

Thông tin bắt buộc:

- Cancellation Reason.
- Cancellation Remark.
- Cancellation Scope.

Bổ sung Supplier-facing Message nếu có RFQ đã gửi Supplier bị ảnh hưởng.

## 9. Cancellation Impact Preview

Bổ sung API phân tích phạm vi ảnh hưởng trước khi xác nhận hủy PR.

Thông tin bao gồm:

- PR Information.
- Cancellation Eligibility.
- Blocking Reasons.
- Related RFQs.
- Related POs.
- Affected PR Items.
- Quantity to Cancel.
- Remaining Quantity.
- Current Reserved Budget.
- Budget Release Amount.
- Remaining Reserved Budget.
- Affected Suppliers.
- Approval Requirement.
- Required Actions.

Backend phải tính toán toàn bộ phạm vi ảnh hưởng.

API Preview không được thay đổi dữ liệu.

Validate lại điều kiện tại thời điểm thực hiện hủy.

## 10. Buyer Portal UI/UX

Bổ sung Cancel PR Action tại màn hình PR Detail.

Thiết kế Cancellation Impact Review Dialog hoặc Drawer theo Enterprise Design System.

Các khu vực:

### PR Information

- PR Code.
- PR Title.
- Requester.
- Department.
- Current Status.

### Cancellation Scope

- Full Cancellation.
- Partial Cancellation nếu được hỗ trợ.

### Item Impact

- Item Code.
- Item Name.
- Requested Quantity.
- Allocated Quantity.
- Ordered Quantity.
- Quantity to Cancel.
- Remaining Quantity.

### Related Documents

- RFQ Code.
- RFQ Status.
- PO Code.
- PO Status.
- Required Actions.

### Budget Impact

- Current Reserved Budget.
- Budget to Release.
- Remaining Reserved Budget.
- Available Budget After Cancellation.

### Cancellation Information

- Cancellation Reason.
- Internal Remark.
- Supplier-facing Message nếu có.

### Action Footer

- Back.
- Confirm Cancellation.
- Request Cancellation Approval nếu yêu cầu phê duyệt.

Hiển thị rõ nguyên nhân không thể hủy và không sử dụng popup xác nhận đơn giản.

## 11. Notification

Tự động gửi thông báo sau khi nghiệp vụ tương ứng thành công.

### Internal Notification

Thông báo cho:

- PR Requester.
- PR Creator.
- Buyer phụ trách.
- Approver.
- Budget Owner nếu có ảnh hưởng ngân sách.

Nội dung bao gồm:

- PR Code.
- Cancellation Status.
- Cancellation Reason.
- Cancelled Items.
- Cancelled Quantity.
- Budget Released đối với người được phép xem.
- Related Documents.

### Supplier Notification

Nếu Cancel PR ảnh hưởng đến RFQ đã gửi Supplier:

- Thông báo RFQ bị hủy hoặc thay đổi phạm vi.
- Hiển thị các Item hoặc Quantity bị ảnh hưởng.
- Thông báo yêu cầu xác nhận hoặc báo giá lại nếu cần.
- Không tiết lộ thông tin ngân sách hoặc ghi chú nội bộ.

Tái sử dụng In-app Notification, Email Notification và Background Job Queue hiện tại.

## 12. Transaction & Data Integrity

Thực hiện các thay đổi nghiệp vụ trong cùng Database Transaction nếu sử dụng chung database:

- PR Cancellation.
- PR Item Cancellation.
- Allocation Reversal.
- Budget Release.
- Related RFQ Updates nếu đủ điều kiện.
- Audit Log.
- Outbox Event.

Rollback toàn bộ nếu bất kỳ nghiệp vụ bắt buộc nào thất bại.

Đảm bảo:

- Không double cancellation.
- Không double budget release.
- Không duplicate ledger entry.
- Không tạo RFQ từ PR Item đã hủy.
- Không tạo PO từ nhu cầu đã hủy.
- Không phát sinh sai lệch ngân sách.
- Kiểm soát concurrent requests.
- Đảm bảo Idempotency và Tenant Isolation.

Gửi Notification bất đồng bộ sau khi transaction commit thành công.

## 13. Audit Trail

Lưu đầy đủ lịch sử hủy PR:

- PR ID.
- Previous Status.
- New Status.
- Cancellation Scope.
- Cancellation Reason.
- Cancellation Remark.
- Requested By.
- Approved By.
- Cancelled By.
- Cancelled At.
- Cancelled Items.
- Cancelled Quantity.
- Budget Released.
- Budget Reversal References.
- Related RFQs.
- Related POs.

Không hard delete PR hoặc dữ liệu lịch sử liên quan.

Bổ sung Cancellation History tại PR Detail.

## 14. API & Technical Requirements

API đề xuất:

- GET /purchase-requisitions/:id/cancellation-impact
- POST /purchase-requisitions/:id/cancel
- GET /purchase-requisitions/:id/cancellation-history

Yêu cầu:

- Review Frontend, Backend và Database Schema hiện tại.
- Tái sử dụng business services và shared components.
- Sử dụng React 19, TypeScript, Ant Design 5 và RTK Query theo kiến trúc dự án.
- Invalidate cache đúng phạm vi PR, RFQ, Budget, Budget Ledger, Approval và Notification.
- Không hardcode trạng thái hoặc điều kiện nghiệp vụ.
- Không reload toàn bộ application.
- Không ảnh hưởng các nghiệp vụ hiện tại ngoài phạm vi thay đổi.

## 15. Expected Outcome

Sau khi Cancel PR thành công:

- Nhu cầu mua hàng tương ứng được hủy.
- PR Item đã hủy không còn khả dụng để tạo RFQ hoặc PO.
- Ngân sách đủ điều kiện được giải phóng về Available Budget.
- Budget Ledger được ghi nhận chính xác và giữ nguyên tính Immutable.
- Các RFQ liên quan được xử lý đúng nghiệp vụ.
- Supplier bị ảnh hưởng nhận được thông báo.
- Người dùng nội bộ nhận được thông báo.
- Cancellation History được lưu đầy đủ.
- Không ảnh hưởng các PR khác hoặc nhu cầu mua hàng còn hiệu lực.
