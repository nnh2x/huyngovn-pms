
# Refactor Purchase Requisition Detail – Enterprise UI/UX, Lifecycle Management & Procurement Traceability

## 1. Objective

Review và refactor toàn bộ màn hình Purchase Requisition Detail trong dự án PMS.

Nâng cấp màn hình từ dạng hiển thị thông tin chứng từ đơn thuần thành Purchase Requisition Management Workspace, hỗ trợ theo dõi đầy đủ vòng đời yêu cầu mua hàng, phê duyệt, số lượng, ngân sách, RFQ, PO và lịch sử nghiệp vụ.

Tích hợp đầy đủ với nghiệp vụ Cancel PR và Cancel RFQ hiện tại.

## 2. Current Issues

- Approval Status và PR Lifecycle Status chưa được phân biệt rõ.
- PR đã hủy một phần nhưng Header vẫn chỉ hiển thị Đã duyệt.
- Tổng giá trị chưa phân biệt Original Amount, Cancelled Amount và Active Amount.
- Cancelled Quantity hiển thị dưới dạng Label nhỏ trong cột số lượng.
- Cancellation History hiển thị raw enum.
- Chưa thể hiện đầy đủ ảnh hưởng ngân sách.
- Chưa thể hiện tiến độ phân bổ RFQ và PO.
- Thiếu Related Documents và Procurement Traceability.
- Bố cục gồm nhiều section xếp dọc, khó mở rộng khi dữ liệu lớn.
- Chưa thể hiện rõ điều kiện thực hiện các Action.

## 3. Enterprise Detail Workspace

Refactor bố cục thành:

- Breadcrumb Navigation.
- Document Header.
- Lifecycle Status.
- Primary Actions.
- Compact Summary Cards.
- Detail Navigation Tabs.
- Workspace Content.

Navigation Tabs:

1. Overview – Tổng quan.
2. Items – Dòng hàng.
3. Budget – Ngân sách.
4. Related Documents – Chứng từ liên quan.
5. Approval – Phê duyệt.
6. Activity History – Lịch sử.

Giữ cố định Document Header và Navigation Tabs khi phù hợp.

Chỉ cuộn trong vùng nội dung Workspace.

Không tải toàn bộ dữ liệu của tất cả tab khi truy cập PR Detail.

Tái sử dụng DetailWorkspace, EnterpriseTable và Global Design System hiện tại.

## 4. Document Header & Action Management

Hiển thị:

- PR Code.
- PR Title.
- Revision.
- Requester.
- Department.
- Document Type.
- Approval Status.
- PR Lifecycle Status.
- Procurement Status.

Review các Action hiện tại và bổ sung nếu nghiệp vụ hỗ trợ:

- Edit PR.
- Submit for Approval.
- Withdraw Approval Request.
- Create RFQ.
- View Related RFQ.
- Cancel PR.
- Cancel Remaining Demand.
- Withdraw Cancellation Request.
- Duplicate PR.
- Export PR.
- View Activity History.

Các Action phải được xác định dựa trên trạng thái, business rules và access scope hiện tại.

Không xây dựng hệ thống phân quyền mới ngoài phạm vi task.

Không hiển thị Action không hợp lệ.

Đối với Action bị chặn nhưng cần người dùng hiểu nguyên nhân, hiển thị disabled state kèm Tooltip.

Không cho phép Cancel PR nhiều lần đối với cùng phạm vi đã hủy.

## 5. Separate Business Status Dimensions

Phân biệt ba nhóm trạng thái:

### Approval Status

Thể hiện kết quả phê duyệt.

### PR Lifecycle Status

Thể hiện hiệu lực của nhu cầu mua hàng:

- Active.
- Pending Cancellation.
- Partially Cancelled.
- Fully Cancelled.
- Closed.

### Procurement Status

Thể hiện tiến độ thực hiện nhu cầu mua hàng:

- Not Allocated.
- Partially Allocated.
- Fully Allocated.
- Partially Ordered.
- Fully Ordered.
- Completed.

Các giá trị trên là business status đề xuất.

Review enum và data model hiện tại trước khi triển khai.

Ưu tiên derive trạng thái tổng hợp từ dữ liệu nghiệp vụ nếu phù hợp, tránh tạo thêm nhiều trạng thái lưu trữ bị trùng lặp hoặc mất đồng bộ.

Không thay đổi Approval Status thành Cancelled chỉ vì một phần PR Item bị hủy.

Backend phải là nguồn xác định trạng thái nghiệp vụ chính thức.

## 6. PR Summary & Financial Overview

Bổ sung Summary Cards:

- Original Requested Amount.
- Cancelled Amount.
- Active Requested Amount.
- Reserved Budget.
- Released Budget.
- Procurement Progress.

Phân biệt rõ:

- Giá trị nhu cầu mua hàng.
- Giá trị ngân sách được giữ.
- Giá trị ngân sách đã hoàn trả.
- Giá trị đã cam kết.
- Giá trị mua hàng thực tế.

Giữ nguyên Original Amount phục vụ audit.

Không ghi đè giá trị ban đầu bằng giá trị sau khi hủy.

Không sử dụng Cancelled Amount thay thế cho Released Budget.

Tính toán chính xác theo Currency, Tax, Discount, Quantity và Exchange Rate hiện tại.

## 7. Overview Tab

Hiển thị thông tin tổng quan:

- PR Information.
- Requester Information.
- Department.
- Cost Center.
- Fiscal Period.
- Budget Period.
- Currency.
- Delivery Requirements.
- Required Date.
- Remarks.
- Revision Information.
- Exchange Rate Snapshot.

Giữ Exchange Rate Snapshot trong collapsible section phù hợp.

Bổ sung Procurement Progress và Quantity Summary.

Không hiển thị thông tin không có dữ liệu dưới dạng nhiều khoảng trắng hoặc dấu gạch ngang không cần thiết.

## 8. PR Item Management

Refactor bảng dòng hàng bằng EnterpriseTable.

Sử dụng Grouped Column Header.

### Item Information

- Item Code.
- Item Name.
- UOM.
- Delivery Location.
- Required Date.

### Quantity Tracking

- Original Requested Quantity.
- Cancelled Quantity.
- Active Quantity.
- RFQ Allocated Quantity.
- Ordered Quantity.
- Received Quantity.
- Available Quantity for RFQ.

### Financial Information

- Unit Price.
- Original Amount.
- Cancelled Amount.
- Active Amount.

### Status & Actions

- Item Lifecycle Status.
- Procurement Status.
- View Item Detail.
- View Allocation.
- View Cancellation History.
- Cancel Remaining Quantity nếu đủ điều kiện.

Không gộp Cancelled Quantity vào Label nhỏ trong cột Requested Quantity.

Format số lượng theo UOM và precision phù hợp.

Không hiển thị 10.0000 nếu nghiệp vụ chỉ cần hiển thị 10.

Không làm mất precision thực tế trong các phép tính.

Các Item đã hủy phải được giữ lại để phục vụ truy vết.

Không hard delete hoặc mặc định ẩn toàn bộ Item đã hủy.

## 9. Item Detail Drawer

Bổ sung Item Detail Drawer.

Hiển thị:

- Item Information.
- Quantity Breakdown.
- Delivery Requirements.
- Item Requirements.
- Budget Allocation.
- Related RFQs.
- Related POs.
- Cancellation Records.
- Attachments nếu có.

Hỗ trợ xem chi tiết phân bổ theo từng Delivery Location nếu data model có hỗ trợ.

Chỉ tải dữ liệu chi tiết khi mở Drawer.

## 10. Procurement Quantity Integrity

Review toàn bộ Quantity Lifecycle.

Đảm bảo phân biệt:

- Requested Quantity.
- Cancelled Quantity.
- Active Quantity.
- Allocated Quantity.
- Ordered Quantity.
- Received Quantity.
- Available Quantity.

Không tính trùng Quantity khi một RFQ Allocation đã được chuyển thành PO.

Không cho phép:

- Tạo RFQ từ Quantity đã hủy.
- Phân bổ vượt nhu cầu còn hiệu lực.
- Tạo RFQ trùng Quantity đã được phân bổ.
- Hủy Quantity đã phát sinh nghĩa vụ mua hàng không thể hoàn tác.
- Hoàn trả Quantity nhiều lần.

Khi Cancel RFQ thành công, Quantity đủ điều kiện được trả về PR Availability.

Khi Cancel PR thành công, Quantity đã hủy không được trả về PR Availability.

Validate lại toàn bộ điều kiện tại Backend khi thực hiện Action.

## 11. Budget Tab

Bổ sung Budget Tracking Workspace.

Hiển thị:

- Budget Line.
- Cost Center.
- Fiscal Period.
- Budget Period.
- Original Reservation.
- Current Reservation.
- Committed Budget.
- Released Budget.
- Actual Spending.

Bổ sung Budget Transaction History:

- Transaction Reference.
- Transaction Type.
- Transaction Amount.
- Related PR Item.
- Related Document.
- Original Ledger Reference.
- Reversal Reference.
- Transaction Date.
- Performed By.

Cho phép truy cập Budget Ledger Detail.

Giữ nguyên nguyên tắc Immutable Budget Ledger.

Không UPDATE hoặc DELETE ledger entry để phản ánh việc hủy PR.

Tái sử dụng Budget Reversal Service hiện tại.

## 12. Related Documents Tab

Bổ sung khả năng truy vết chứng từ liên quan:

- RFQ.
- Supplier Quotation.
- Negotiation.
- Award.
- Purchase Order.
- Goods Receipt nếu module tồn tại.
- Budget Ledger.
- Cancellation Request.

Hiển thị:

- Document Code.
- Document Type.
- Document Status.
- Related Item.
- Allocated Quantity.
- Document Amount.
- Created Date.
- Last Updated Date.

Hỗ trợ truy cập trực tiếp chứng từ.

Hỗ trợ lọc theo Document Type và Status.

Hiển thị cả chứng từ đã hủy để phục vụ audit.

Không suy diễn quan hệ chứng từ dựa trên tên hoặc mã chứng từ.

Sử dụng quan hệ dữ liệu thực tế từ Backend.

## 13. Approval Tab

Refactor Approval Workflow hiện tại.

Hiển thị theo Timeline hoặc Step-based Workflow.

Bao gồm:

- Approval Step.
- Approver.
- Approval Status.
- Requested Date.
- Approved Date.
- Approval Remark.
- Rejection Reason.
- Delegation Information nếu có.

Phân biệt Original PR Approval và Cancellation Approval.

Không trộn hai workflow thành một tiến trình duy nhất.

## 14. Activity & Cancellation History

Thay thế Cancellation History dạng raw enum bằng localized Timeline hoặc EnterpriseTable.

Mapping các event hiện tại:

- cancellation_requested: Đã gửi yêu cầu hủy.
- cancellation_withdrawn: Đã rút yêu cầu hủy.
- cancelled: Đã thực hiện hủy.

Bổ sung mapping cho các event khác thực tế tồn tại trong hệ thống.

Hiển thị:

- Event Type.
- Event Status.
- Actor.
- Timestamp.
- Reason.
- Remark.
- Cancellation Scope.
- Affected Items.
- Cancelled Quantity.
- Cancelled Amount.
- Budget Released.
- Related Documents.

Sử dụng Actor hoặc Người thực hiện thay cho Người hủy đối với các event chưa thực hiện hủy.

Sử dụng Event Time thay cho Thời điểm hủy đối với lịch sử tổng hợp.

Hỗ trợ filter theo Event Type, Actor và Date Range.

Sắp xếp sự kiện mới nhất trước.

Không ghi đè lịch sử cũ.

## 15. Improve Cancel PR Experience

Tích hợp Cancellation Impact Preview đã triển khai.

Trước khi hủy, hiển thị:

- Phạm vi hủy.
- Item bị ảnh hưởng.
- Quantity có thể hủy.
- Quantity không thể hủy.
- RFQ liên quan.
- PO liên quan.
- Budget Release Amount.
- Approval Requirement.
- Blocking Reasons.

Hỗ trợ Full Cancellation và Partial Cancellation theo business rules hiện tại.

Sau khi hủy thành công:

- Cập nhật PR Lifecycle Status.
- Cập nhật Item Quantity.
- Cập nhật Active Amount.
- Cập nhật Budget Summary.
- Cập nhật Related Documents.
- Cập nhật Activity Timeline.
- Cập nhật Action Eligibility.

Không reload toàn bộ application.

## 16. Improve Create RFQ Experience

Khi người dùng chọn Create RFQ từ PR Detail:

- Chỉ hiển thị Item và Quantity đủ điều kiện.
- Không chọn mặc định Item đã hủy.
- Hiển thị Available Quantity theo từng Item.
- Hiển thị Quantity đã phân bổ.
- Hiển thị các RFQ liên quan.
- Cho phép chọn phạm vi Item hợp lệ.

Nếu không còn Quantity khả dụng, không cho phép tạo RFQ.

Nếu PR đang có yêu cầu hủy chờ duyệt, áp dụng các ràng buộc đối với phạm vi Quantity bị ảnh hưởng.

Validate lại availability tại Backend trước khi tạo RFQ.

## 17. Pagination, Filter & Table Layout

Áp dụng EnterpriseTable đã được chuẩn hóa.

Hỗ trợ:

- Server-side Pagination cho dữ liệu lớn.
- Search.
- Status Filter.
- Column Visibility.
- Column Resizing.
- Fixed Columns.
- Sticky Header.
- Fixed Pagination Footer.
- Internal Scroll.
- Horizontal Scroll.
- Grouped Column Header.

Không hiển thị toàn bộ lịch sử hoặc chứng từ liên quan trên một trang dài vô hạn.

Tích hợp với mục Tùy chỉnh giao diện hiện tại.

Không hardcode màu sắc của Table trong PR Detail.

## 18. Semantic Design System

Tái sử dụng StatusTag, FinancialIndicator và các shared components hiện tại.

Đảm bảo:

- Trạng thái dễ phân biệt.
- Màu chữ nổi bật hơn màu nền.
- Không hiển thị raw enum.
- Không sử dụng màu xanh cho tất cả trạng thái.
- Phân biệt rõ Approved, Active, Partially Cancelled và Fully Cancelled.
- Hỗ trợ localization tiếng Việt và tiếng Anh.
- Format Currency, Quantity và Date nhất quán.

## 19. Performance Optimization

Tích hợp với Global Frontend Performance Optimization.

- Lazy-load từng Tab.
- Lazy-load Item Detail Drawer.
- Tối ưu RTK Query Cache.
- Selective Cache Invalidation.
- Stable Table Columns.
- Stable Row Keys.
- Hạn chế unnecessary re-render.
- Không mount toàn bộ nội dung của tất cả Tab.
- Không gọi lại toàn bộ PR Detail khi chuyển Tab.
- Không tải toàn bộ Budget Ledger hoặc Activity History khi chưa cần.
- Giữ filter, pagination và scroll state khi phù hợp.
- Sử dụng Skeleton đúng phạm vi nội dung.

Đảm bảo thao tác chuyển Tab và mở Drawer không bị giật hoặc khựng.

## 20. API & Data Integrity

Review toàn bộ Frontend, Backend và Database Schema liên quan.

Bổ sung API hoặc mở rộng API hiện tại cho:

- PR Summary.
- Item Quantity Tracking.
- Procurement Progress.
- Budget Summary.
- Budget Transactions.
- Related Documents.
- Approval History.
- Activity History.
- Available Actions.

Tái sử dụng service hiện tại.

Không duplicate business logic giữa Frontend và Backend.

Backend chịu trách nhiệm xác định số lượng, giá trị, trạng thái và điều kiện nghiệp vụ chính thức.

Đảm bảo Tenant Isolation, transaction consistency và idempotency.

## 21. Expected Outcome

- PR Detail có bố cục hiện đại, rõ ràng và chuyên nghiệp.
- Phân biệt Approval Status, Lifecycle Status và Procurement Status.
- Hiển thị chính xác giá trị ban đầu, đã hủy và còn hiệu lực.
- Theo dõi được toàn bộ Quantity Lifecycle.
- Truy vết được ngân sách giữ, cam kết và hoàn trả.
- Truy cập được các RFQ, PO và chứng từ liên quan.
- Lịch sử nghiệp vụ dễ đọc và có đầy đủ thông tin.
- Không tạo RFQ từ nhu cầu đã hủy.
- Không phân bổ vượt Quantity khả dụng.
- Không phát sinh sai lệch ngân sách.
- Không làm mất dữ liệu lịch sử.
- Tích hợp Global Table Appearance và Global Performance Optimization.
- Không ảnh hưởng các nghiệp vụ hiện tại ngoài phạm vi thay đổi.

Thực hiện trực tiếp trên source code hiện tại, không dừng lại ở việc đề xuất UI/UX hoặc tạo mockup.
