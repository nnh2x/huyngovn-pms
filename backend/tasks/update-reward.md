# Refactor RFQ Award Detail & Closed RFQ Workspace – Enterprise UI/UX

Review và refactor toàn bộ màn hình RFQ Detail, đặc biệt là tab Award và trạng thái Closed RFQ của dự án PMS.

## 1. General Requirements

- Review toàn bộ Frontend, Backend, API, entity và business workflow hiện tại trước khi triển khai.
- Sử dụng React 19, TypeScript, Ant Design 5 và RTK Query theo kiến trúc hiện tại.
- Tái sử dụng EnterpriseTable, shared components, Design System và Workspace Layout.
- Không thay đổi nghiệp vụ hiện có ngoài phạm vi yêu cầu.
- Không hardcode dữ liệu, trạng thái, số tiền hoặc thông tin chứng từ.
- Chuẩn hóa toàn bộ thuật ngữ và hỗ trợ i18n.

## 2. Page Header

- Thiết kế lại Header theo Enterprise Detail Workspace.
- Hiển thị RFQ Number, Title, Status, Buyer, Created Date, Closed Date và Approval Status nếu có.
- Tích hợp AI Analysis, Export và Related Documents.
- Giữ Header cố định khi cuộn nội dung.
- Khi RFQ đã đóng, hiển thị thông báo Read-only ngắn gọn, không chiếm quá nhiều không gian.

## 3. Workflow Progress

- Refactor workflow thành Compact Stepper.
- Hỗ trợ Expand/Collapse.
- Khi RFQ đã đóng, mặc định thu gọn.
- Cho phép xem lịch sử từng giai đoạn thông qua Drawer.
- Trạng thái phải được xác định từ Backend.

## 4. Financial & Award Summary

Phân chia KPI thành hai nhóm:

Financial Summary:
- Estimated Purchase Value.
- Awarded Item Value.
- Shipping Cost.
- Total Award Value.
- Item Cost Savings.
- Total Procurement Savings nếu có cùng cơ sở so sánh.

Award Summary:
- Total Awarded Items.
- Selected Suppliers.
- Delivery Locations.
- Generated Purchase Orders.
- PO Conversion Progress.

Bổ sung Cost Breakdown Chart, hiển thị rõ tiền hàng và chi phí vận chuyển.

Kiểm tra tính nhất quán của toàn bộ số liệu, quy tắc làm tròn, currency precision và công thức tính tổng giữa Backend và Frontend.

## 5. Awarded Items Table

Refactor thành EnterpriseTable hỗ trợ:

- Grouped Column Header.
- Expandable Rows.
- Group by Supplier.
- Group by PR.
- Group by Delivery Location.
- Search, Filter, Reset và Reload.
- Column Visibility.
- Column Resizing.
- Sticky Header.
- Horizontal Scroll.
- Fixed Pagination.
- Internal Vertical Scroll.

Mỗi Awarded Item cần thể hiện rõ:

- Item Code, Item Name và UOM.
- PR Number và PR Line.
- Supplier và Quotation Number.
- Requested Quantity và Awarded Quantity.
- Estimated Unit Price và Awarded Unit Price.
- Price Variance.
- Delivery Locations.
- Shipping Cost.
- Tax nếu áp dụng.
- Total Award Value.

Khi mở rộng Item, hiển thị chi tiết phân bổ số lượng, đơn giá, chi phí vận chuyển và tổng tiền theo từng Delivery Location.

Không sử dụng màu sắc làm phương thức duy nhất để nhận diện Supplier hoặc Delivery Location.

## 6. Purchase Order Tracking

Phân biệt rõ hai trạng thái:

- Trước khi tạo PO: hiển thị Purchase Order Preview.
- Sau khi tạo PO: hiển thị Related Purchase Orders thực tế.

Khi RFQ đã đóng, không tiếp tục hiển thị PO Preview nếu PO thực tế đã được tạo.

Mỗi PO cần thể hiện:

- PO Number.
- PO Date.
- PO Type.
- Supplier.
- Source RFQ.
- Source PR và PR Lines.
- Awarded Items.
- Delivery Locations.
- Total Quantity.
- Total PO Value.
- PO Status.

Hỗ trợ trường hợp một RFQ có nhiều nhà cung cấp được trao thầu và phát sinh nhiều PO tương ứng.

Cho phép truy cập PO Detail trực tiếp từ RFQ.

## 7. Document Traceability

Bổ sung Document Flow:

PR → RFQ → Quotation → Award → PO.

Cho phép truy xuất chứng từ nguồn ở cấp Document và Line Item.

Không chỉ liên kết bằng Document Number; cần duy trì quan hệ ID giữa các entity theo data model thực tế.

## 8. Approved Award Snapshot

- Hiển thị thông tin phiên bản Snapshot đã duyệt.
- Người phê duyệt và thời gian phê duyệt.
- Dữ liệu Award đã duyệt phải được bảo toàn.
- Không cho phép chỉnh sửa dữ liệu đã khóa.
- Không sử dụng giá hiện tại từ Master Data để ghi đè dữ liệu lịch sử.
- Bổ sung Audit Trail và khả năng xem lịch sử thay đổi.

## 9. Backend Requirements

- Review API RFQ Detail, Award Summary và Purchase Order Relationship.
- Tối ưu API response, tránh N+1 queries.
- Đảm bảo tenant isolation.
- Validate trạng thái RFQ và Award tại Backend.
- Trả về đầy đủ thông tin liên kết PR, RFQ, Quotation, Award và PO.
- Đảm bảo RFQ chỉ được đóng khi đáp ứng đầy đủ điều kiện nghiệp vụ chuyển đổi Award sang PO hiện hành.
- Không tự tạo dữ liệu PO hoặc hiển thị trạng thái hoàn tất khi dữ liệu chưa được xác nhận.

## 10. Performance & UI/UX

- Hạn chế unnecessary re-render.
- Lazy load nội dung từng tab.
- Chỉ tải dữ liệu chi tiết khi expand Item hoặc mở Drawer.
- Sử dụng RTK Query cache và invalidation phù hợp.
- Giữ nguyên scroll position và pagination khi chuyển tab.
- Sử dụng Skeleton Loading thay vì làm trắng toàn bộ màn hình.
- Đảm bảo responsive trên Laptop, Desktop và màn hình lớn.
- Tối ưu độ mượt khi mở Drawer, Expand Row và chuyển Tab.

Trước khi triển khai, phân tích As-Is, đề xuất To-Be, xác định các component và API cần thay đổi. Sau đó thực hiện đồng bộ Frontend và Backend, không chỉ chỉnh sửa giao diện bề mặt.