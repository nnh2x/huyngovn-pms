
# Refactor RFQ Negotiation History – Enterprise UI/UX & Price Analysis

Review và refactor toàn bộ màn hình Negotiation History thuộc module RFQ của dự án PMS theo tiêu chuẩn Enterprise UI/UX, tập trung vào khả năng theo dõi lịch sử đàm phán, phân tích biến động giá và đánh giá phản hồi của Supplier.

## 1. General Requirements

- Review toàn bộ Frontend, Backend, API, database schema và nghiệp vụ Negotiation hiện tại trước khi triển khai.
- Sử dụng React, TypeScript, Ant Design 5 và RTK Query theo kiến trúc hiện tại.
- Tái sử dụng Design System, shared components, workspace layout và theme tokens.
- Không hardcode dữ liệu, trạng thái hoặc công thức nghiệp vụ.
- Không làm mất dữ liệu lịch sử hoặc ảnh hưởng đến các chức năng RFQ hiện tại.
- Giữ nguyên tính toàn vẹn và traceability của lịch sử đàm phán.

## 2. Summary Dashboard

Bổ sung vùng Summary Cards compact phía trên màn hình:

- Total Negotiation Rounds.
- Total Participating Suppliers.
- Total Negotiated Items.
- Supplier Response Rate.
- Target Saving.
- Response Saving.
- Final Saving nếu đã có giá được chốt.

Các chỉ số phải được tính từ dữ liệu thực tế và đồng bộ với Backend.

Không đánh đồng giá mục tiêu, giá phản đề xuất và giá cuối cùng được chấp thuận.

## 3. Negotiation Price Trend

Bổ sung biểu đồ phân tích biến động giá qua từng vòng đàm phán.

- Original Price.
- Previous Negotiated Price.
- Buyer Target Price.
- Supplier Response Price.
- Final Agreed Price nếu có.

Hỗ trợ lựa chọn Item, Supplier, Quotation và Delivery Location.

Cho phép so sánh nhiều Supplier trên cùng một Item khi dữ liệu có cùng currency, UOM và phạm vi chi phí.

Tooltip phải hiển thị giá, vòng đàm phán, phần trăm biến động và trạng thái phản hồi.

Cho phép Collapse/Expand vùng phân tích để tối ưu không gian hiển thị bảng.

## 4. Multiple View Modes

Hỗ trợ ba chế độ hiển thị:

- Group by Negotiation Round.
- Group by Item.
- Group by Supplier.

Mặc định sử dụng Group by Negotiation Round.

Sắp xếp vòng đàm phán mới nhất lên đầu, tự động mở rộng vòng mới nhất và thu gọn các vòng trước đó.

Giữ nguyên filter và scroll position khi chuyển đổi chế độ xem nếu phù hợp.

## 5. Negotiation History Table

Refactor Ant Design Table theo Grouped Column Header.

Nhóm General Information:

- Negotiation Round.
- Quotation Reference.
- Supplier.
- Item Code.
- Item Name.
- Delivery Location nếu có.

Nhóm Previous Price:

- Previous Item Price.
- Previous Delivery Cost.

Nhóm Buyer Target:

- Target Item Price.
- Target Delivery Cost.
- Target Reduction Amount.
- Target Reduction Percentage.

Nhóm Supplier Response:

- Response Item Price.
- Response Delivery Cost.
- Response Status.
- Response Time.
- Supplier Remark.

Nhóm Negotiation Analysis:

- Negotiation Gap.
- Response Saving.
- Cumulative Saving.
- Final Saving nếu đã chốt giá.

Chỉ hiển thị các nhóm chi phí phù hợp với nghiệp vụ thực tế.

Phân biệt rõ Item Price và Delivery Cost theo từng Delivery Location. Không hiển thị các giá trị chi phí mà người dùng không xác định được thuộc điểm giao hàng nào.

## 6. Table Interaction & Layout

- Sử dụng Expandable Rows hoặc Grouped Rows để hạn chế lặp lại thông tin Supplier, Quotation và Negotiation Round.
- Fixed Table Header.
- Fixed các cột định danh quan trọng bên trái.
- Fixed Action Column bên phải nếu có.
- Fixed Pagination.
- Chỉ scroll bên trong vùng Table.
- Hỗ trợ horizontal scroll khi không đủ không gian.
- Không tạo nested scrollbar không cần thiết.
- Hỗ trợ Column Visibility và Compact Density.
- Căn phải các cột số tiền, phần trăm và số lượng.
- Không sử dụng quá nhiều Tag cho các giá trị biến động giá thông thường.

## 7. Filter Dropdown

Thiết kế Collapsible Filter Panel bao gồm:

- Negotiation Round.
- Supplier.
- Quotation.
- Item.
- Delivery Location.
- Response Status.
- Date Range.

Bổ sung Apply, Reset và Reload.

Hiển thị số lượng filter đang được áp dụng.

## 8. Supplier Response Status

Chuẩn hóa UI theo trạng thái nghiệp vụ thực tế:

- Pending Response.
- Accepted Target Price.
- Counter Offer.
- Rejected.
- Final Agreed nếu được hỗ trợ.

Phân biệt rõ trạng thái phản hồi và mức độ tiết kiệm chi phí.

Không hiển thị Counter Offer dưới dạng Accepted.

## 9. Negotiation Detail Drawer

Khi click vào một bản ghi, mở Detail Drawer hiển thị:

- Thông tin Item và Supplier.
- Giá ban đầu.
- Giá trước đàm phán.
- Buyer Target.
- Supplier Response.
- Biến động giá.
- Buyer Remark.
- Supplier Remark.
- Created By.
- Created At.
- Responded At.
- Lịch sử các vòng liên quan.

Dữ liệu lịch sử phải ở chế độ read-only, không cho phép chỉnh sửa trực tiếp các bản ghi đã phát sinh.

## 10. Performance & User Experience

- Sử dụng RTK Query cache và query arguments phù hợp.
- Hạn chế unnecessary re-render.
- Không refetch toàn bộ dữ liệu khi chỉ thay đổi UI view mode.
- Sử dụng server-side filtering, pagination hoặc virtualization khi cần thiết.
- Bổ sung Skeleton Loading, Empty State và Error State.
- Đảm bảo thao tác mở Drawer, Expand Row, chuyển tab và filter mượt mà.
- Không gây layout shift khi loading dữ liệu.

## 11. Design Direction

Thiết kế theo phong cách modern enterprise procurement platform.

Ưu tiên:

- Clean and compact layout.
- Clear visual hierarchy.
- Data readability.
- Consistent spacing.
- Price comparison.
- Supplier response visibility.
- Negotiation traceability.

Không chỉ cải thiện CSS. Cần refactor component architecture, data presentation, business calculations và interaction flow để màn hình thực sự hỗ trợ Buyer phân tích và ra quyết định đàm phán.
