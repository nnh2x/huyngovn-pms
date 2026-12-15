
# Global UI/UX Audit & Refactor – Enterprise Label, Tag, Badge and Status Design System

## 1. Objective

Thực hiện rà soát và chuẩn hóa toàn bộ Label, Tag, Badge, Status Indicator, Financial Indicator và Semantic Color trên toàn bộ dự án PMS.

Xây dựng một hệ thống hiển thị trạng thái nhất quán, chuyên nghiệp, dễ đọc, có độ tương phản cao và phù hợp với Enterprise Application.

Đây là yêu cầu refactor ở cấp Global Design System, không giới hạn tại một màn hình hoặc module cụ thể.

## 2. Scope of Implementation

Rà soát toàn bộ Buyer Portal và Supplier Portal, bao gồm:

- Dashboard.
- Purchase Requisition.
- Request for Quotation.
- Supplier Management.
- Supplier Response.
- Quotation Management.
- Negotiation.
- Evaluation.
- Award.
- Purchase Order.
- Budget Management.
- Budget Ledger.
- Approval Workflow.
- Cancellation Workflow.
- Master Data.
- Notification Center.
- Import/Export Processing.
- Background Job Management.
- Các shared components và module hiện có khác.

Rà soát tất cả vị trí sử dụng:

- Ant Design Tag.
- Ant Design Badge.
- Custom Status Label.
- Status Chip.
- Priority Indicator.
- Financial Indicator.
- Trend Indicator.
- Approval Status.
- Notification Status.
- Validation Status.
- Workflow Status.
- Custom CSS dùng để hiển thị trạng thái.

Không bỏ sót các component được triển khai riêng lẻ trong từng page.

## 3. Global UI/UX Audit

Trước khi triển khai, thực hiện audit toàn bộ source code Frontend.

Xác định:

- Các component hiển thị trạng thái đang bị duplicate.
- Các màu sắc được hardcode trực tiếp.
- Các trạng thái khác nhau nhưng sử dụng cùng màu sắc và icon gây nhầm lẫn.
- Các trạng thái giống nhau nhưng hiển thị không nhất quán giữa các module.
- Các Tag có màu chữ quá nhạt.
- Các Tag có độ tương phản thấp.
- Các Label có kích thước, padding và border radius không đồng nhất.
- Các Badge quá lớn hoặc quá nhỏ.
- Các trường hợp sử dụng Tag không đúng mục đích.
- Các trạng thái chưa có mapping.
- Các trạng thái không được hỗ trợ localization.
- Các component bị override CSS không nhất quán.

Lập danh sách các component và màn hình cần refactor trước khi thay đổi.

## 4. Component Classification

Phân biệt rõ mục đích của từng loại component.

### Status Tag

Dùng để hiển thị trạng thái nghiệp vụ.

Ví dụ:

- Draft.
- Pending Approval.
- Approved.
- Rejected.
- Cancelled.
- Completed.

### Category Tag

Dùng để phân loại dữ liệu.

Ví dụ:

- Document Type.
- Supplier Type.
- Item Category.
- Budget Type.

Sử dụng màu trung tính hoặc màu phân loại phù hợp, không gây nhầm lẫn với trạng thái nghiệp vụ.

### Trend Indicator

Dùng để thể hiện biến động dữ liệu.

Ví dụ:

- Price Increased.
- Price Decreased.
- No Change.
- Budget Variance.
- Negotiation Difference.

Không sử dụng Status Tag thay thế cho Trend Indicator.

### Count Badge

Dùng để hiển thị số lượng.

Ví dụ:

- Unread Notifications.
- Pending Tasks.
- Pending Responses.

### Priority Indicator

Dùng để thể hiện mức độ ưu tiên.

Ví dụ:

- Critical.
- High.
- Medium.
- Low.

### Validation Indicator

Dùng để thể hiện kết quả kiểm tra dữ liệu.

Ví dụ:

- Valid.
- Invalid.
- Missing Information.
- Incomplete.

Mỗi loại component phải có visual hierarchy phù hợp với mục đích sử dụng.

## 5. Semantic Color System

Xây dựng centralized semantic color tokens.

Mỗi semantic color cần định nghĩa:

- Foreground Color.
- Background Color.
- Border Color.
- Icon Color.

### Success

Sử dụng cho trạng thái thành công, đã được xác nhận hoặc hoàn thành.

- Foreground: #166534
- Background: #DCFCE7
- Border: #BBF7D0

### Processing

Sử dụng cho trạng thái đang thực hiện hoặc đang xử lý.

- Foreground: #1D4ED8
- Background: #DBEAFE
- Border: #BFDBFE

### Warning

Sử dụng cho trạng thái cần chú ý, chờ phản hồi hoặc có nguy cơ phát sinh vấn đề.

- Foreground: #92400E
- Background: #FEF3C7
- Border: #FDE68A

### Danger

Sử dụng cho trạng thái lỗi, từ chối hoặc thất bại.

- Foreground: #B91C1C
- Background: #FEE2E2
- Border: #FECACA

### Neutral

Sử dụng cho bản nháp, dữ liệu lịch sử hoặc trạng thái không hoạt động.

- Foreground: #475569
- Background: #F1F5F9
- Border: #CBD5E1

### Negotiation / Alternative

Sử dụng cho trạng thái phản đề xuất hoặc yêu cầu thay đổi nếu phù hợp với nghiệp vụ.

- Foreground: #6D28D9
- Background: #F3E8FF
- Border: #DDD6FE

Các mã màu trên là định hướng thiết kế. Review và điều chỉnh theo Design Tokens hiện tại của PMS.

Không hardcode các mã màu trực tiếp trong từng page.

## 6. Status Mapping System

Xây dựng centralized status mapping theo từng business domain.

Ví dụ:

- Purchase Requisition Status.
- RFQ Status.
- Quotation Status.
- Negotiation Status.
- Approval Status.
- Purchase Order Status.
- Budget Status.
- Supplier Status.
- Background Job Status.

Mỗi status mapping bao gồm:

- Business Status Value.
- Display Label.
- Translation Key.
- Semantic Tone.
- Icon.
- Visual Variant.
- Tooltip Description nếu cần.

Không sử dụng một global mapping chỉ dựa trên tên status nếu cùng tên nhưng khác ý nghĩa giữa các module.

Không thay đổi Backend Status Enum chỉ để phục vụ UI.

Không sử dụng màu sắc làm yếu tố duy nhất để phân biệt trạng thái.

Các trạng thái cùng nhóm semantic có thể dùng chung màu nhưng phải phân biệt được bằng label, icon hoặc visual variant phù hợp.

## 7. Typography & Readability

Chuẩn hóa typography cho toàn bộ Label, Tag và Badge.

Yêu cầu:

- Font size mặc định 12–13px.
- Font weight 500–600.
- Line height nhất quán.
- Text color có độ tương phản cao với background.
- Không sử dụng font weight quá mỏng.
- Không sử dụng màu chữ pastel trên nền pastel.
- Không sử dụng opacity làm giảm khả năng đọc của text.
- Không viết hoa toàn bộ nếu không có yêu cầu nghiệp vụ.
- Không cắt mất nội dung trạng thái quan trọng.
- Hỗ trợ đầy đủ tiếng Việt và tiếng Anh.

Đảm bảo chữ là thành phần nổi bật nhất của Label.

Background chỉ đóng vai trò hỗ trợ nhận diện trạng thái.

## 8. Accessibility & Contrast

Tuân thủ WCAG 2.2 AA đối với các component liên quan.

- Text contrast ratio tối thiểu 4.5:1 đối với chữ thông thường.
- Đảm bảo khả năng nhận diện trên nền trắng, nền xám, zebra row và selected row.
- Không phụ thuộc hoàn toàn vào màu sắc.
- Sử dụng icon hoặc text để hỗ trợ phân biệt trạng thái.
- Đảm bảo khả năng đọc khi hiển thị trong Table, Card, Drawer và Modal.
- Kiểm tra các trạng thái hover, selected và disabled.
- Hỗ trợ Dark Mode nếu hệ thống hiện tại có hỗ trợ.

Không sử dụng hiệu ứng opacity hoặc CSS filter làm giảm contrast ngoài chủ đích.

## 9. Component Size & Shape

Chuẩn hóa kích thước theo các variant:

### Compact

Sử dụng trong bảng dữ liệu có mật độ cao.

- Height: 20–22px.
- Font size: 12px.
- Compact horizontal padding.

### Default

Sử dụng trong List, Card và Detail Page.

- Height: 24px.
- Font size: 12–13px.
- Horizontal padding: 8–10px.

### Large

Sử dụng cho trạng thái chính của Document Header.

- Height: 28–30px.
- Font size: 13px.

Yêu cầu chung:

- Border radius thống nhất.
- Icon và text căn giữa theo chiều dọc.
- Icon size phù hợp với typography.
- Không tạo fixed width gây thừa khoảng trắng.
- Không sử dụng border quá dày.
- Không sử dụng shadow cho Status Tag thông thường.
- Không tạo hình dạng pill cho tất cả component một cách mặc định.

## 10. Visual Variants

Hỗ trợ các visual variant phù hợp:

- Soft: nền nhạt, chữ đậm.
- Outline: nền trung tính, border và chữ theo semantic tone.
- Solid: sử dụng có chọn lọc cho trạng thái cần nhấn mạnh.
- Text: chỉ sử dụng chữ và icon.
- Dot: chấm trạng thái kết hợp label.

Soft Variant là lựa chọn mặc định cho Status Tag trong Table.

Không sử dụng Solid Variant hàng loạt vì sẽ làm giảm visual hierarchy.

Không biến mọi thông tin trong bảng thành Tag hoặc Badge.

## 11. Financial & Trend Indicator Standardization

Chuẩn hóa toàn bộ chỉ số tài chính và biến động.

Bao gồm:

- Price Increase.
- Price Decrease.
- Negotiation Target.
- Supplier Counter Offer.
- Agreed Savings.
- Budget Variance.
- Budget Utilization.
- Remaining Budget.
- Overspending.
- Percentage Change.

Yêu cầu:

- Sử dụng Arrow Up và Arrow Down phù hợp.
- Hiển thị dấu âm hoặc dương theo ngữ cảnh.
- Format percentage nhất quán.
- Format currency theo Currency của chứng từ.
- Căn phải giá trị số trong Table.
- Sử dụng tabular numbers khi phù hợp.

Không mặc định tăng là xấu và giảm là tốt trong mọi nghiệp vụ.

Ví dụ:

- Giá mua giảm: có thể là favorable.
- Chi phí tăng: có thể là unfavorable.
- Ngân sách khả dụng tăng: có thể là favorable.
- Mức tiết kiệm giảm: có thể là unfavorable.

Tách riêng Direction và Business Impact.

Direction:

- Increase.
- Decrease.
- Unchanged.

Business Impact:

- Favorable.
- Unfavorable.
- Neutral.

Không sử dụng mức giảm giá mục tiêu như một khoản tiết kiệm đã đạt được.

## 12. Shared Component Architecture

Xây dựng hoặc refactor reusable components phù hợp với kiến trúc dự án.

Các component đề xuất:

- StatusTag.
- SemanticTag.
- CategoryTag.
- PriorityTag.
- TrendIndicator.
- FinancialIndicator.
- ValidationIndicator.
- CountBadge.
- WorkflowStatus.
- ApprovalStatus.

Các props cần được chuẩn hóa:

- Status.
- Domain.
- Label.
- Tone.
- Size.
- Variant.
- Icon.
- Tooltip.
- Disabled.

Tách riêng business status mapping và presentation logic.

Không yêu cầu từng page tự khai báo màu sắc, font size hoặc CSS riêng.

Tên component có thể điều chỉnh theo convention hiện tại.

## 13. Ant Design Theme Integration

Sử dụng React 19, TypeScript và Ant Design 5 theo kiến trúc hiện tại.

Tích hợp với:

- ConfigProvider.
- Global Design Tokens.
- Component Tokens.
- Shared Theme Configuration.
- Semantic Color Tokens.
- Typography Tokens.
- Spacing Tokens.

Review cấu hình theme hiện tại trước khi bổ sung.

Không tạo thêm Design System độc lập gây xung đột với Ant Design.

Hạn chế sử dụng inline style, !important và CSS override không cần thiết.

## 14. Table & Data Density Optimization

Rà soát tất cả Table sử dụng Label, Tag và Badge.

Yêu cầu:

- Không làm tăng Row Height không cần thiết.
- Không để Tag xuống dòng tùy tiện.
- Không để Tag bị cắt khi cuộn ngang.
- Không sử dụng nhiều Badge cho cùng một thông tin.
- Căn chỉnh nhất quán giữa các dòng.
- Phân biệt Primary Status và Secondary Status.
- Giảm visual noise khi có nhiều cột trạng thái.
- Đảm bảo khả năng đọc trong bảng có hàng trăm bản ghi.

Ưu tiên sử dụng text thông thường cho thông tin không cần semantic emphasis.

## 15. Cross-Portal Consistency

Áp dụng đồng thời trên Buyer Portal và Supplier Portal.

- Cùng trạng thái nghiệp vụ phải có cách hiển thị nhất quán.
- Cùng loại component phải sử dụng chung Design Tokens.
- Không duplicate shared components giữa hai Portal.
- Giữ nguyên ngữ cảnh nghiệp vụ riêng của từng Portal.
- Không làm thay đổi access scope hoặc business logic.

## 16. Global Refactoring Strategy

Thực hiện theo thứ tự:

Phase 1 – Global UI Audit.

Phase 2 – Semantic Color & Typography Tokens.

Phase 3 – Shared Component Standardization.

Phase 4 – Domain Status Mapping.

Phase 5 – Financial & Trend Indicator Refactoring.

Phase 6 – Replace Legacy Components Across All Modules.

Phase 7 – Remove Duplicate CSS and Hardcoded Styles.

Phase 8 – Global Visual Consistency Review.

Không chỉ tạo shared components mới mà bỏ lại các component cũ đang được sử dụng.

Đảm bảo toàn bộ màn hình được migrate sang tiêu chuẩn mới.

Không thay đổi API Contract hoặc nghiệp vụ Backend nếu không cần thiết.

## 17. Expected Outcome

- Toàn bộ Label, Tag và Badge có thiết kế nhất quán.
- Chữ nổi bật, rõ ràng và dễ đọc hơn màu nền.
- Các trạng thái nghiệp vụ dễ phân biệt.
- Không gây nhầm lẫn giữa Status, Category, Priority và Trend Indicator.
- Đảm bảo contrast theo WCAG 2.2 AA.
- Không còn màu sắc hardcode rải rác trong các page đã refactor.
- Buyer Portal và Supplier Portal sử dụng chung Design System.
- Giảm duplicate code và CSS.
- Dễ dàng bổ sung trạng thái mới trong tương lai.
- Tối ưu trải nghiệm trên Table, Dashboard, Detail Page, Drawer và Modal.
- Đảm bảo giao diện đạt tiêu chuẩn Enterprise Application.

Ưu tiên Readability, Accessibility, Semantic Consistency, Visual Hierarchy và Maintainability trên toàn bộ PMS.
