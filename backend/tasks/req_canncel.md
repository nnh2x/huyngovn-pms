
# Implement Enterprise RFQ Cancellation & Rollback Workflow

Review và triển khai toàn bộ nghiệp vụ Cancel RFQ trong dự án PMS, đảm bảo xử lý đồng bộ RFQ, Purchase Requisition, Budget, Supplier Response, Quotation, Award, Notification và Audit Trail.

Đây là nghiệp vụ Procurement Cancellation & Rollback, không đơn thuần là cập nhật trạng thái RFQ thành CANCELLED.

## 1. General Requirements

- Review toàn bộ Frontend, Backend, Database Schema và nghiệp vụ RFQ hiện tại trước khi triển khai.
- Review các quan hệ giữa RFQ, PR, PR Item, Budget, Supplier Invitation, Quotation, Negotiation, Award và PO.
- Tái sử dụng service, repository, shared components và business rules hiện tại.
- Không hardcode status, transaction type hoặc business conditions.
- Không xóa dữ liệu lịch sử.
- Không ảnh hưởng các nghiệp vụ ngoài phạm vi hủy RFQ.
- Đảm bảo Tenant Isolation.
- Áp dụng đồng bộ trên Buyer Portal và Supplier Portal.

## 2. Cancellation Eligibility

Xây dựng centralized cancellation validation.

Kiểm tra:

- RFQ status.
- PR và PR Item liên quan.
- PR Item Allocation.
- Supplier Invitation.
- Supplier Response.
- Quotation.
- Negotiation.
- Award.
- Purchase Order.
- Budget Reservation và Commitment.
- Approval Workflow.
- Fiscal Period và Budget Period nếu có liên quan.

Cho phép hủy RFQ chưa hoàn tất và chưa phát sinh nghĩa vụ mua hàng không thể hoàn tác.

Nếu RFQ đã có Award, phải kiểm tra điều kiện hoàn tác Award.

Nếu RFQ đã phát sinh PO còn hiệu lực, không cho phép hủy trực tiếp. Hiển thị danh sách PO cần xử lý trước.

Không cho phép hủy RFQ đã Cancelled hoặc Completed.

Không tự động cascade cancel PO.

Mapping toàn bộ điều kiện với status enum và business rules thực tế.

## 3. Cancellation Impact Preview

Bổ sung API phân tích phạm vi ảnh hưởng trước khi hủy.

Trả về:

- Cancellation Eligibility.
- Blocking Reasons.
- Related PRs.
- Related PR Items.
- Quantity to Restore.
- Affected Suppliers.
- Affected Quotations.
- Affected Negotiations.
- Related Awards.
- Related POs.
- Budget Reversal Amount.
- Budget Restoration Amount.
- Budget Release Amount.
- Currency.
- Approval Requirement.
- Warnings.

API Preview không được thay đổi dữ liệu.

Backend phải validate lại toàn bộ điều kiện tại thời điểm thực hiện hủy để tránh sử dụng dữ liệu preview đã lỗi thời.

## 4. Cancellation Information

Yêu cầu Buyer khai báo:

- Cancellation Reason Code.
- Internal Cancellation Remark.
- Supplier-facing Cancellation Message.

Phân biệt nội dung nội bộ và nội dung gửi cho nhà cung cấp.

Không gửi ghi chú nội bộ hoặc thông tin ngân sách cho Supplier.

Ghi nhận:

- Cancelled By.
- Cancelled At.
- Cancellation Reason.
- Previous Status.
- Cancellation Request ID.
- Approved By và Approved At nếu có phê duyệt.

## 5. Cancellation Approval Workflow

Review cơ chế Approval Workflow hiện tại.

Tái sử dụng document type cancellation nếu phù hợp.

Nếu có cấu hình yêu cầu phê duyệt:

- Tạo Cancellation Request.
- Chuyển sang trạng thái Pending Cancellation Approval hoặc sử dụng trạng thái request tương ứng.
- Chưa hoàn trả PR hoặc ngân sách khi chưa được phê duyệt.
- Ngăn các thao tác xung đột với yêu cầu hủy đang chờ xử lý.
- Approve: validate lại và thực hiện hủy.
- Reject hoặc Withdraw: khôi phục khả năng thao tác theo trạng thái nghiệp vụ hợp lệ.

Nếu không có cấu hình phê duyệt, thực hiện hủy trực tiếp.

Không tự xây dựng hệ thống Approval hoặc Permission mới ngoài phạm vi yêu cầu.

## 6. PR Item Allocation Reversal

Khi RFQ bị hủy:

- Xác định chính xác từng PR Item được phân bổ vào RFQ.
- Xác định số lượng đã phân bổ.
- Hoàn tác đúng số lượng thuộc RFQ bị hủy.
- Không hoàn trả vượt số lượng đã phân bổ.
- Không ảnh hưởng các RFQ hoặc PO khác đang sử dụng cùng PR Item.
- Không xóa quan hệ lịch sử giữa PR và RFQ.
- Đánh dấu allocation đã được hoàn tác hoặc không còn hiệu lực.
- Tính toán lại Available Quantity.
- Tính toán lại PR Item Status.
- Tính toán lại PR Header Status dựa trên toàn bộ Item.
- Đưa PR Item đủ điều kiện trở lại danh sách có thể tạo RFQ mới.

Không chuyển toàn bộ PR về Approved một cách mặc định.

Không tự động hủy PR.

Không yêu cầu phê duyệt lại PR nếu nội dung PR không thay đổi và phê duyệt vẫn hợp lệ.

## 7. Budget Reversal & Restoration

Review toàn bộ Budget Lifecycle và Budget Ledger hiện tại.

Xác định ngân sách đang được quản lý tại PR, RFQ hoặc PO.

Nguyên tắc:

- Nếu ngân sách vẫn được giữ tại PR, không hoàn trả trùng lặp khi hủy RFQ.
- Nếu RFQ có Reservation riêng, hoàn tác đúng Reservation thuộc RFQ.
- Nếu Reservation được chuyển từ PR sang RFQ, chuyển lại ngân sách về PR.
- Nếu RFQ có Commitment riêng, thực hiện Reversal khi đủ điều kiện.
- Chỉ giải phóng ngân sách về Available Budget nếu không còn nghĩa vụ giữ ngân sách tương ứng.
- Không tự động giải phóng PR Reservation khi PR vẫn còn nhu cầu mua hàng.
- Không ảnh hưởng ngân sách của các PR, RFQ hoặc PO khác.

Tuân thủ Immutable Budget Ledger:

- Không UPDATE ledger entry cũ.
- Không DELETE ledger entry cũ.
- Không bypass database trigger bảo vệ ledger.
- Tạo Reversal Entry hoặc Compensating Entry.
- Tham chiếu Original Transaction.
- Tham chiếu RFQ, PR, PR Item và Cancellation Request.
- Sử dụng đúng Fiscal Period, Budget Period, Cost Center, Budget Line và Currency theo nghiệp vụ hiện tại.
- Không tự động ghi giao dịch vào kỳ ngân sách đã đóng.
- Xử lý trường hợp kỳ ngân sách đã đóng theo quy tắc Finance hiện tại.
- Đảm bảo không double reversal.
- Đảm bảo Budget Balance và Budget Ledger nhất quán.

Tái sử dụng Budget Service hiện tại thay vì trực tiếp cập nhật số dư ngân sách từ RFQ Service.

## 8. Supplier Invitation & Quotation Cancellation

Xử lý tất cả Supplier đã được gửi RFQ.

- Vô hiệu hóa Supplier Invitation.
- Ngăn Supplier tiếp tục phản hồi.
- Khóa Draft Quotation.
- Ngăn Submit hoặc Resubmit Quotation.
- Kết thúc Negotiation đang hoạt động.
- Vô hiệu hóa Quotation đã gửi đối với việc đánh giá và lựa chọn Supplier.
- Giữ nguyên dữ liệu báo giá, file đính kèm và lịch sử phản hồi.
- Giữ nguyên lịch sử trạng thái trước khi hủy.
- Không hard delete Quotation hoặc Supplier Response.

Nếu có Award, xử lý theo điều kiện hoàn tác Award hiện tại.

Backend phải kiểm tra RFQ status trên tất cả mutation API liên quan, không chỉ disable button trên Frontend.

## 9. Supplier Notification

Sau khi Cancellation Transaction thành công, tự động thông báo cho tất cả Supplier đã được gửi RFQ.

Notification Type đề xuất: RFQ_CANCELLED.

Thông tin:

- RFQ Code.
- RFQ Title.
- Buyer Company.
- Cancellation Date.
- Supplier-facing Cancellation Message.
- Link đến RFQ Detail.

Hỗ trợ:

- In-app Notification.
- Email Notification.
- Realtime Notification nếu hệ thống hiện tại hỗ trợ.

Không gửi thông tin nội bộ, ngân sách hoặc dữ liệu của Supplier khác.

Sử dụng Background Job Queue và Transactional Outbox.

Hỗ trợ Retry, Idempotency, Delivery Status và Failed Job Tracking.

Notification thất bại không được rollback nghiệp vụ hủy RFQ đã commit thành công.

## 10. Internal Notification

Thông báo cho các đối tượng nội bộ có liên quan theo nghiệp vụ hiện tại:

- PR Requester.
- Buyer phụ trách.
- RFQ Creator.
- Approver.
- Budget Owner nếu có ảnh hưởng ngân sách.

Nội dung cần thể hiện:

- RFQ đã bị hủy.
- PR Item và số lượng được hoàn trả.
- PR có thể tiếp tục tạo RFQ mới nếu đủ điều kiện.
- Kết quả xử lý ngân sách đối với người được phép xem.

## 11. Buyer Portal UI/UX

Bổ sung Cancel RFQ Action tại RFQ Detail.

Chỉ hiển thị hoặc enable action khi đáp ứng điều kiện nghiệp vụ.

Thiết kế Cancellation Impact Review Dialog theo Enterprise Design System.

Các section:

### RFQ Information

- RFQ Code.
- RFQ Title.
- Current Status.

### Impact Summary

- Related PRs.
- Related PR Items.
- Quantity to Restore.
- Affected Suppliers.
- Submitted Quotations.
- Negotiations.
- Related Awards và POs nếu có.

### PR Restoration Details

Hiển thị theo từng PR và PR Item:

- PR Code.
- Item Code.
- Item Name.
- Allocated Quantity.
- Restored Quantity.
- Available Quantity After Cancellation.

### Budget Impact

- Current Reserved Amount.
- Reversal Amount.
- Restored to PR.
- Released to Available Budget.
- Remaining Reservation.

Phân biệt rõ hoàn trả ngân sách về PR và giải phóng ngân sách khả dụng.

### Cancellation Information

- Cancellation Reason.
- Internal Remark.
- Supplier-facing Message.

### Confirmation

- Hiển thị cảnh báo nghiệp vụ.
- Hiển thị Blocking Reasons.
- Yêu cầu người dùng xác nhận đã kiểm tra phạm vi ảnh hưởng.
- Cancel hoặc Request Cancellation tùy theo Approval Workflow.

Không sử dụng popup xác nhận đơn giản cho nghiệp vụ này.

## 12. Supplier Portal UI/UX

Khi RFQ bị hủy:

- Hiển thị Cancelled Status.
- Hiển thị Cancellation Date.
- Hiển thị Supplier-facing Cancellation Message.
- Disable Submit, Edit, Resubmit và Negotiation Actions.
- Chuyển RFQ sang chế độ Read-only.
- Cho phép tra cứu lịch sử báo giá theo nghiệp vụ hiện tại.
- Không xóa RFQ khỏi lịch sử Supplier.
- Cập nhật RFQ List, Dashboard và Notification Center.
- Hiển thị thông báo rõ ràng nếu Supplier đang mở form báo giá tại thời điểm RFQ bị hủy.

## 13. Database Transaction & Consistency

Xử lý các thay đổi dữ liệu nghiệp vụ trong cùng Database Transaction nếu cùng database.

Bao gồm:

- RFQ Cancellation.
- PR Allocation Reversal.
- Budget Reversal.
- Supplier Invitation Invalidation.
- Quotation Invalidation.
- Negotiation Termination.
- Award Reversal nếu đủ điều kiện.
- Audit Log.
- Outbox Event.

Nếu bất kỳ nghiệp vụ bắt buộc nào thất bại, rollback toàn bộ transaction.

Không để xảy ra trạng thái:

- RFQ đã hủy nhưng PR chưa hoàn trả.
- RFQ đã hủy nhưng ngân sách chưa được xử lý.
- Ngân sách đã hoàn trả nhưng RFQ vẫn hoạt động.
- RFQ đã hủy nhưng Supplier vẫn có thể gửi báo giá.

Nếu các nghiệp vụ nằm ở nhiều service hoặc database khác nhau, sử dụng cơ chế orchestration và compensating transaction phù hợp thay vì giả định có distributed transaction.

## 14. Concurrency & Idempotency

Đảm bảo an toàn khi nhiều thao tác xảy ra đồng thời:

- Buyer hủy RFQ trong lúc Supplier gửi báo giá.
- Buyer hủy RFQ trong lúc Award đang được thực hiện.
- Buyer hủy RFQ trong lúc PO đang được tạo.
- Nhiều người cùng thực hiện Cancel RFQ.
- Retry Cancellation Request.

Sử dụng transaction locking, optimistic concurrency hoặc cơ chế phù hợp với kiến trúc hiện tại.

Không tạo duplicate reversal entry.

Không hoàn trả PR Quantity nhiều lần.

Không gửi duplicate Notification cho cùng Cancellation Event.

## 15. Audit Trail

Lưu toàn bộ lịch sử hủy:

- RFQ ID.
- Previous Status.
- New Status.
- Cancellation Reason.
- Internal Remark.
- Requested By.
- Approved By.
- Cancelled By.
- Cancelled At.
- Related PRs.
- Restored PR Quantity.
- Budget Reversal References.
- Affected Suppliers.
- Affected Quotations.
- Notification Delivery Status.

Không cho phép chỉnh sửa hoặc xóa lịch sử hủy trái với cơ chế Audit hiện tại.

## 16. API & Frontend Integration

Review API hiện tại và bổ sung các endpoint phù hợp với convention dự án.

API đề xuất:

- GET /rfqs/:id/cancellation-impact
- POST /rfqs/:id/cancel
- GET /rfqs/:id/cancellation-history

Nếu có Approval Workflow, tích hợp với API Approval hiện tại.

Frontend sử dụng React, TypeScript, Ant Design và RTK Query.

- Tái sử dụng shared components.
- Invalidate cache đúng phạm vi RFQ, PR, Budget, Quotation và Notification.
- Không reload toàn bộ application.
- Hiển thị loading và error state rõ ràng.
- Không hiển thị cancellation success trước khi Backend xác nhận thành công.
- Đồng bộ trạng thái giữa Buyer Portal và Supplier Portal.

## 17. Expected Outcome

Sau khi hủy RFQ thành công:

- RFQ chuyển sang Cancelled.
- Supplier không thể tiếp tục gửi báo giá.
- PR Item được hoàn trả đúng số lượng.
- PR đủ điều kiện có thể tạo RFQ mới.
- Ngân sách được hoàn tác hoặc hoàn trả đúng nguồn.
- Budget Ledger giữ nguyên tính Immutable.
- Quotation và lịch sử nghiệp vụ được bảo toàn.
- Các Supplier liên quan nhận được thông báo.
- Người dùng nội bộ liên quan được thông báo.
- Audit Trail đầy đủ.
- Không phát sinh duplicate transaction.
- Không ảnh hưởng các quy trình mua hàng khác.

Ưu tiên Data Integrity, Financial Consistency, Transaction Safety và Enterprise User Experience.
