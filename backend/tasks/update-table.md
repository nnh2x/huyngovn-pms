
# Complete EnterpriseTable Framework & Global Table Appearance Customization – Audit Gap Resolution

## 1. Objective

Tiếp tục triển khai và hoàn thiện Global Table Component trong dự án PMS dựa trên kết quả audit source code hiện tại.

Kết quả audit xác định EnterpriseTable mới là wrapper của Ant Design Table với một số tiện ích, chưa đáp ứng đầy đủ yêu cầu về Global Table Framework, Table Appearance Customization, User Preferences, Accessibility và Global Migration.

Yêu cầu xử lý toàn bộ các khoảng trống đã được xác định, không chỉ đưa ra đánh giá hoặc đề xuất giải pháp.

Tận dụng kiến trúc hiện tại, không xây dựng lại từ đầu nếu không cần thiết.

Áp dụng đồng bộ trên Buyer Portal và Supplier Portal.

## 2. Existing Implementation

Review và mở rộng các thành phần hiện tại:

- EnterpriseTable.tsx.
- PreferencesDrawer.tsx.
- preferencesSlice.ts.
- antd-theme.ts.
- ConfigProvider.
- Global Design Tokens.
- Shared Workspace Layout.
- Existing Table Column Preferences.

Theo kết quả audit:

- EnterpriseTable đã hỗ trợ các props gốc của Ant Design Table.
- Đã có column search, column visibility, column resizing và một số tiện ích hiển thị.
- Một số cấu hình cột đang được lưu theo tableId trong localStorage.
- Preferences Drawer đã hỗ trợ Light/Dark Mode, theme màu, border radius và chế độ hỗ trợ người dùng mù màu.
- Có 31 file sử dụng EnterpriseTable và 45 file có nhắc đến Table tại thời điểm audit.
- Nhiều màn hình vẫn sử dụng Ant Design Table trực tiếp.

Các số liệu trên chỉ là thống kê file ban đầu, không phải tổng số Table Instance.

Không xem những tính năng Ant Design hỗ trợ thông qua props là các tính năng đã được chuẩn hóa toàn hệ thống.

## 3. Complete Table Inventory

Thực hiện kiểm kê toàn bộ Table Instance trong source code.

Không chỉ tìm kiếm theo tên file hoặc import statement.

Rà soát:

- Ant Design Table.
- EnterpriseTable.
- Editable Table.
- Nested Table.
- Expandable Table.
- Grouped Column Table.
- Dashboard Table.
- Modal Table.
- Drawer Table.
- Selection Table.
- Import Preview Table.
- Financial Table.
- Các Custom Table khác.

Lập Table Inventory với các thông tin:

- Module.
- Portal.
- Page.
- Component Path.
- Table ID.
- Table Type.
- Current Implementation.
- Pagination Mode.
- Filtering Mode.
- Sorting Mode.
- Editable Behavior.
- Fixed Columns.
- Expandable Behavior.
- Business Constraints.
- Migration Status.

Phân loại:

- Ready to Migrate.
- Requires Adapter.
- Requires Business-specific Handling.
- Approved Exception.

Không thay thế hàng loạt Table bằng EnterpriseTable nếu chưa xác định đầy đủ nghiệp vụ của từng bảng.

## 4. Upgrade Existing EnterpriseTable

Nâng cấp EnterpriseTable.tsx hiện tại thay vì tạo thêm wrapper trùng lặp.

Đảm bảo EnterpriseTable tiếp tục tương thích với Ant Design Table Props.

Chuẩn hóa các capability dùng chung:

- Pagination.
- Sorting.
- Filtering.
- Column Search.
- Column Visibility.
- Column Resizing.
- Column Reordering.
- Column Pinning.
- Row Selection.
- Expandable Rows.
- Nested Tables.
- Grouped Headers.
- Editable Cells.
- Summary Rows.
- Sticky Header.
- Fixed Pagination.
- Horizontal Scroll.
- Internal Vertical Scroll.
- Loading State.
- Empty State.
- Error State.
- Virtual Scroll khi phù hợp.

Thiết kế capability configuration để từng màn hình có thể bật hoặc tắt các tính năng phù hợp.

Không bắt buộc mọi bảng phải sử dụng toàn bộ capability.

Giữ backward compatibility với các màn hình đang sử dụng EnterpriseTable.

## 5. Table Appearance Settings

Mở rộng PreferencesDrawer.tsx hiện tại.

Bổ sung section:

**Bảng dữ liệu – Table Appearance**

Không tạo thêm Settings Page độc lập.

Chia cấu hình thành các nhóm:

### 5.1. Header Appearance

Cho phép tùy chỉnh:

- Header Background Color.
- Header Text Color.
- Header Font Size.
- Header Font Weight.
- Header Height.
- Header Divider Color.
- Grouped Header Background Color.
- Grouped Header Text Color.

Đảm bảo chữ tiêu đề nổi bật hơn màu nền.

Phân biệt rõ Parent Header và Child Header.

### 5.2. Body Appearance

Cho phép tùy chỉnh:

- Table Background Color.
- Row Background Color.
- Row Text Color.
- Alternate Row Background Color.
- Hover Row Background Color.
- Selected Row Background Color.
- Selected Row Text Color.
- Expanded Row Background Color.
- Nested Table Background Color.
- Summary Row Background Color.
- Summary Row Text Color.

Các trạng thái Normal, Hover, Selected và Expanded phải dễ phân biệt.

Không để tất cả trạng thái sử dụng màu gần giống nhau.

### 5.3. Border & Shape

Cho phép tùy chỉnh:

- Outer Border.
- Horizontal Divider.
- Vertical Divider.
- Border Color.
- Divider Color.
- Border Radius.

Tách riêng màu đường viền ngoài và đường phân cách dữ liệu nếu cần thiết.

### 5.4. Typography

Cho phép tùy chỉnh:

- Body Font Size.
- Header Font Size.
- Header Font Weight.
- Body Font Weight.
- Numeric Font Weight.
- Line Height.

Sử dụng font family hiện tại của Global Design System.

Hỗ trợ tabular numbers cho dữ liệu số và tiền tệ.

### 5.5. Table Density

Hỗ trợ:

- Compact.
- Standard.
- Comfortable.
- Custom.

Cho phép điều chỉnh:

- Row Height.
- Header Height.
- Cell Padding Horizontal.
- Cell Padding Vertical.

Sử dụng min-height và padding phù hợp thay vì ép fixed height khiến nội dung bị cắt.

Đảm bảo Editable Cell, Checkbox, Action Button và Validation Message vẫn hoạt động bình thường.

## 6. Advanced Color Customization

Sử dụng Ant Design ColorPicker hoặc shared ColorPicker hiện tại.

Hỗ trợ:

- Preset Colors.
- Custom Color.
- HEX Input.
- RGB Input.
- Recent Colors.
- Reset Individual Color.
- Reset Color Group.

Không giới hạn người dùng chỉ được chọn một số màu theme có sẵn.

Hiển thị trực tiếp mã màu đang sử dụng.

Validate màu trước khi áp dụng.

Hạn chế hoặc xử lý alpha channel nếu màu trong suốt làm ảnh hưởng khả năng tính contrast.

Không áp dụng opacity lên toàn bộ Table hoặc Row.

## 7. Table Appearance Presets

Bổ sung các preset:

- Enterprise Default.
- Modern Blue.
- Minimal White.
- High Contrast.
- Compact Data Grid.
- Dark Header.
- Custom.

Mỗi preset phải là một bộ cấu hình hoàn chỉnh, không chỉ thay đổi Header Background.

Cho phép người dùng chọn preset và tiếp tục chỉnh sửa từng thuộc tính.

Khi thay đổi thuộc tính của preset, chuyển cấu hình sang Custom.

Preset phải tương thích với Light Mode, Dark Mode và Color Blind Mode hiện tại.

Không ghi đè hoặc vô hiệu hóa các accessibility preferences đã có.

## 8. Live Table Preview

Bổ sung Live Preview trực tiếp trong Preferences Drawer.

Sử dụng chính EnterpriseTable thực tế để render preview.

Không xây dựng một bảng HTML hoặc component mô phỏng có styling khác với bảng đang sử dụng trong hệ thống.

Preview cần có:

- Normal Header.
- Grouped Header.
- Normal Row.
- Alternate Row.
- Hover Row.
- Selected Row.
- Expanded Row.
- Nested Table.
- Status Tag.
- Financial Indicator.
- Editable Cell.
- Summary Row.
- Pagination.

Sử dụng dữ liệu minh họa.

Khi thay đổi màu sắc hoặc typography, preview phải cập nhật ngay lập tức.

Không gọi Business API khi thay đổi cấu hình giao diện.

Không reload application.

## 9. Centralized Table Theme Resolver

Mở rộng antd-theme.ts và hệ thống Design Tokens hiện tại.

Xây dựng centralized Table Theme Resolver.

Trách nhiệm:

- Resolve System Defaults.
- Resolve Global Theme.
- Resolve Light/Dark Mode.
- Resolve Accessibility Preferences.
- Resolve User Table Appearance.
- Resolve Per-table Overrides.
- Validate Color Contrast.
- Apply Mandatory Business Constraints.

Thứ tự ưu tiên đề xuất:

1. System Default.
2. Global Theme.
3. Appearance Preset.
4. User Table Appearance.
5. Per-table Overrides.
6. Accessibility Constraints.
7. Mandatory Business Constraints.

Tích hợp với Ant Design Table Component Tokens được hỗ trợ bởi phiên bản hiện tại.

Đối với thuộc tính Ant Design chưa hỗ trợ trực tiếp, sử dụng centralized CSS variables hoặc shared styling layer.

Không hardcode màu sắc trong từng page.

Không tạo nhiều Theme Provider độc lập gây xung đột.

Không sử dụng CSS override toàn cục làm ảnh hưởng Table bên trong Modal, Drawer hoặc Nested Table.

## 10. Preferences State Management

Mở rộng preferencesSlice.ts hiện tại.

Phân biệt:

- Default Preferences.
- Saved Preferences.
- Applied Preferences.
- Draft Preferences.

Luồng xử lý:

- Khi mở Settings, tạo Draft từ Saved Preferences.
- Khi chỉnh sửa, cập nhật Draft và Live Preview.
- Apply để áp dụng cấu hình vào giao diện.
- Save để lưu cấu hình.
- Cancel để khôi phục cấu hình đã lưu trước đó.
- Reset Section để khôi phục một nhóm cấu hình.
- Restore Default để khôi phục toàn bộ Table Appearance.

Không làm mất các Preferences hiện tại khi bổ sung Table Appearance.

Hỗ trợ Configuration Version và Migration.

Không reset toàn bộ Redux Store khi thay đổi Theme.

## 11. User Preferences Persistence

Review cơ chế lưu Preferences hiện tại.

Khắc phục vấn đề localStorage key chỉ chứa tableId.

Tất cả cấu hình cá nhân phải được cô lập theo:

- User ID.
- Tenant ID.
- Portal Type nếu cần.
- Theme Mode.
- Table ID đối với cấu hình riêng.
- Configuration Version.

Không sử dụng tableId làm khóa định danh duy nhất.

### Backend Persistence

Tái sử dụng User Preferences Service nếu đã tồn tại.

Nếu chưa có, bổ sung cơ chế lưu Preferences trên Backend phù hợp với kiến trúc hiện tại.

Hỗ trợ:

- Load User Preferences.
- Update User Preferences.
- Reset User Preferences.
- Cross-device Synchronization.
- Configuration Versioning.

Backend phải xác định User và Tenant từ authentication context hợp lệ.

Không tin tưởng userId hoặc tenantId tùy ý được gửi từ Client.

### LocalStorage

Chỉ sử dụng làm cache hoặc fallback có kiểm soát.

Đảm bảo:

- Namespaced Storage Keys.
- User Isolation.
- Tenant Isolation.
- Session Change Handling.
- Logout Handling.
- Safe Migration.

Không tự động gán cấu hình legacy không xác định được chủ sở hữu cho người dùng hiện tại.

Khi chuyển User hoặc Tenant, phải tải đúng Preferences tương ứng.

Không hiển thị cấu hình của User hoặc Tenant trước đó.

## 12. Advanced Column Personalization

Hoàn thiện Column Settings hiện tại.

Giữ nguyên các chức năng đã có:

- Column Visibility.
- Column Resizing.
- Column Search.

Bổ sung:

- Drag-and-drop Column Reordering.
- Pin Left.
- Pin Right.
- Unpin Column.
- Reset Column Width.
- Reset Column Order.
- Restore Default Columns.
- Save Column Preferences.

Mỗi cột cần có stable column ID.

Không sử dụng translated title hoặc array index làm định danh lưu cấu hình.

Hỗ trợ cấu hình:

- Required Column.
- Hideable.
- Reorderable.
- Resizable.
- Pinnable.
- Default Visibility.
- Default Width.
- Default Order.

Các cột bắt buộc theo nghiệp vụ không được phép ẩn.

Đảm bảo tương thích với Grouped Column Header, Dynamic Columns và Fixed Columns.

Khi schema cột thay đổi, merge cấu hình đã lưu với định nghĩa cột mới một cách an toàn.

Không làm mất cột mới hoặc giữ lại cấu hình cột không còn tồn tại.

## 13. Pagination Standardization

Nâng cấp pagination hiện tại.

Page Size Options:

- 
- 
- 
- 

Cho phép cấu hình:

- Default Page Size.
- Show Total Records.
- Show Size Changer.
- Show Quick Jumper.
- Compact Pagination.
- Pagination Alignment.

Phân biệt rõ:

- Client-side Pagination.
- Server-side Pagination.
- Group-based Pagination.

EnterpriseTable không được tự động chuyển Server-side Pagination thành Client-side Pagination.

Đối với Server-side Pagination:

- Page và Page Size phải được truyền đúng đến API.
- Total Records phải lấy từ Backend.
- Reset về trang đầu tiên khi filter thay đổi.
- Không fetch toàn bộ dữ liệu chỉ để phân trang ở Frontend.
- Xử lý trang hiện tại không còn hợp lệ sau khi xóa hoặc cập nhật dữ liệu.

Đối với các màn hình có pagination theo Round, Supplier hoặc Item Group, giữ nguyên đơn vị phân trang nghiệp vụ.

## 14. Global Table Layout & Scroll

Khắc phục việc internal scroll hiện chủ yếu phụ thuộc workspace dạng .ws-list--fill.

Review toàn bộ List Workspace, Detail Workspace, Form Workspace, Modal và Drawer.

Chuẩn hóa:

- Sticky Table Header.
- Fixed Pagination Footer.
- Internal Vertical Scroll.
- Horizontal Scroll.
- Fixed Columns.
- Responsive Table Container.
- Grouped Header Alignment.

Đối với bảng danh sách chính:

- Header màn hình giữ cố định.
- Filter Toolbar giữ cố định khi phù hợp.
- Table Header giữ cố định.
- Table Body cuộn trong phạm vi Workspace.
- Pagination Footer luôn có thể truy cập.
- Không kéo dài toàn bộ trang theo số lượng bản ghi.

Đối với bảng trong Detail, Modal hoặc Drawer:

- Sử dụng scroll behavior phù hợp với container.
- Không ép tất cả bảng sử dụng full-height layout.
- Không tạo nested scrollbar không cần thiết.

Sử dụng layout measurement phù hợp với kiến trúc hiện tại.

Không hardcode chiều cao dựa trên một viewport cụ thể.

## 15. Table Display Preferences

Bổ sung các tùy chọn:

- Zebra Rows.
- Hover Highlight.
- Selected Row Highlight.
- Horizontal Dividers.
- Vertical Dividers.
- Outer Border.
- Header Bold.
- Cell Text Wrapping.
- Cell Ellipsis.
- Tooltip for Truncated Text.
- Sticky Header.
- Fixed Pagination.

Cho phép cấu hình mặc định ở cấp Global và override tại từng Table nếu được hỗ trợ.

Không cho phép User Preferences vô hiệu hóa các yêu cầu bắt buộc của màn hình nghiệp vụ.

## 16. Accessibility & Auto Contrast

Bổ sung Color Contrast Utility dùng chung.

Kiểm tra contrast giữa:

- Header Text và Header Background.
- Body Text và Normal Row.
- Body Text và Alternate Row.
- Body Text và Hover Row.
- Selected Text và Selected Background.
- Expanded Row Text và Background.
- Summary Text và Summary Background.

Đảm bảo contrast ratio tối thiểu 4.5:1 đối với chữ thông thường.

Khi người dùng chọn màu không đạt yêu cầu:

- Hiển thị cảnh báo.
- Hiển thị Contrast Ratio.
- Đề xuất màu chữ phù hợp.
- Hỗ trợ Auto Contrast.
- Ngăn lưu cấu hình không đáp ứng yêu cầu đọc nội dung quan trọng.

Đảm bảo tương thích với chế độ hỗ trợ người dùng mù màu hiện tại.

Không chỉ sử dụng màu sắc để phân biệt Selected, Error, Warning hoặc Business Status.

## 17. Semantic Status Protection

Tích hợp với Global Label, Tag, Badge & Status Design System.

Phân biệt:

- Decorative Colors.
- Business Semantic Colors.
- Financial Semantic Colors.

Table Appearance chỉ được điều chỉnh màu sắc trình bày bảng.

Không ghi đè trực tiếp:

- Status Tag Colors.
- Approval Status.
- Validation Status.
- Financial Indicators.
- Price Trend Indicators.
- Error Messages.
- Warning Indicators.

Đảm bảo các trạng thái nghiệp vụ luôn dễ phân biệt trên tất cả màu nền bảng được hỗ trợ.

Không sử dụng CSS selector chung để ghi đè màu chữ của toàn bộ phần tử con trong Table.

## 18. Virtual Scroll & Large Dataset

Review các bảng có lượng dữ liệu lớn.

Chỉ áp dụng Virtual Scroll khi phù hợp với:

- Table Type.
- Row Height.
- Expandable Rows.
- Editable Cells.
- Fixed Columns.
- Grouped Headers.
- Ant Design Version.

Không bật Virtual Scroll mặc định cho tất cả bảng.

Không làm mất dữ liệu đang nhập khi một dòng bị unmount khỏi vùng hiển thị.

Đảm bảo Virtual Scroll không thay thế Server-side Pagination.

## 19. Performance & Interaction Optimization

Tối ưu trải nghiệm khi:

- Thay đổi màu sắc.
- Thay đổi Density.
- Resize Column.
- Reorder Column.
- Pin Column.
- Expand Row.
- Change Page.
- Change Filter.
- Change Sorting.
- Open Preferences Drawer.

Yêu cầu:

- Không gọi Business API khi thay đổi Appearance.
- Không remount toàn bộ Table khi đổi màu.
- Không reset Pagination, Sorting hoặc Filter khi đổi Theme.
- Không làm mất Row Selection.
- Không làm mất dữ liệu đang nhập.
- Không làm mất Expanded Row State.
- Hạn chế unnecessary re-render.
- Sử dụng stable row keys.
- Memoize column definitions khi phù hợp.
- Debounce thao tác lưu cấu hình phát sinh liên tục.

Không đánh đồng API Response Time với toàn bộ UI Response Time.

Review cả React Rendering, Layout Recalculation và Browser Paint nếu có hiện tượng giật hoặc khựng.

## 20. Global Migration – Buyer & Supplier Portal

Thực hiện migrate theo Table Inventory đã lập.

Rà soát toàn bộ module hiện tại, bao gồm:

- Dashboard.
- Purchase Requisition.
- RFQ.
- Supplier Management.
- Quotation.
- Negotiation History.
- Evaluation.
- Award.
- Purchase Order.
- Budget.
- Budget Ledger.
- Approval.
- Cancellation.
- Master Data.
- Notification.
- Import/Export.
- Các module khác.

Đối với từng Table:

- Xác định nghiệp vụ hiện tại.
- Xác định capability cần sử dụng.
- Migrate sang EnterpriseTable hoặc shared adapter phù hợp.
- Tích hợp Table Appearance.
- Tích hợp User Preferences.
- Giữ nguyên API Contract.
- Giữ nguyên business validation.
- Giữ nguyên các chức năng đặc thù.

Không chỉ tạo component mới rồi dừng triển khai.

Không bỏ qua các bảng đang dùng Ant Design Table trực tiếp.

Nếu một bảng không thể migrate vì yêu cầu đặc thù, phải ghi nhận lý do và đảm bảo bảng đó vẫn kế thừa Global Table Appearance ở mức phù hợp.

## 21. Implementation Phases

### Phase 1 – Inventory & Architecture Review

- Kiểm kê toàn bộ Table Instance.
- Xác định dependency.
- Phân loại bảng.
- Xác định migration strategy.

### Phase 2 – Theme & Preferences Foundation

- Table Appearance Schema.
- Table Theme Resolver.
- Ant Design Token Integration.
- Preferences State Management.
- User/Tenant Isolation.
- Backend Persistence.

### Phase 3 – Appearance Settings

- Preferences Drawer.
- Advanced Color Picker.
- Appearance Presets.
- Typography.
- Density.
- Live Preview.
- Auto Contrast.

### Phase 4 – EnterpriseTable Capability Upgrade

- Column Reordering.
- Column Pinning.
- Required Columns.
- Pagination Standardization.
- Scroll Behavior.
- Display Preferences.

### Phase 5 – Global Migration

- Buyer Portal.
- Supplier Portal.
- Specialized Tables.
- Remove Duplicate Styling.
- Resolve Legacy Table Usage.

### Phase 6 – Final Implementation Review

- Đối chiếu toàn bộ yêu cầu với kết quả triển khai thực tế.
- Rà soát runtime behavior của từng nhóm bảng.
- Xác định các capability chưa hoàn tất.
- Ghi nhận các trường hợp ngoại lệ và lý do.

Không kết luận task hoàn thành chỉ vì đã bổ sung shared component hoặc thay đổi Theme Tokens.

## 22. Implementation Completion Report

Sau khi triển khai, cung cấp báo cáo kết quả gồm:

- Tổng số Table Instance đã kiểm kê.
- Số bảng đã migrate.
- Số bảng sử dụng EnterpriseTable.
- Số bảng sử dụng shared adapter.
- Số bảng còn sử dụng Ant Design Table trực tiếp.
- Danh sách ngoại lệ và lý do.
- Danh sách file đã tạo.
- Danh sách file đã cập nhật.
- Các Backend API đã bổ sung.
- Các Database Migration đã bổ sung nếu có.
- Các Preferences đã hỗ trợ.
- Các vấn đề về Accessibility đã xử lý.
- Các vấn đề về User/Tenant Isolation đã xử lý.
- Các vấn đề chưa hoàn thành.
- Các giới hạn kỹ thuật còn tồn tại.

Phân biệt rõ:

- Implemented.
- Partially Implemented.
- Not Implemented.
- Approved Exception.

Không đánh dấu Implemented nếu tính năng mới chỉ tồn tại dưới dạng props hoặc cấu hình nhưng chưa được tích hợp thực tế.

## 23. Definition of Done

Task chỉ được xem là hoàn thành khi:

- EnterpriseTable hiện tại đã được nâng cấp thành shared framework.
- Table Appearance xuất hiện trong mục Tùy chỉnh giao diện.
- Người dùng có thể tùy chỉnh màu Header, Body, Row, Border và Typography.
- Có Appearance Presets và Custom Color Picker.
- Có Live Preview sử dụng EnterpriseTable thực tế.
- Có Contrast Validation và Auto Contrast.
- Có đầy đủ Column Visibility, Resize, Reorder, Pin và Reset cho các bảng phù hợp.
- Các cột bắt buộc được bảo vệ.
- Pagination được chuẩn hóa.
- Header, Footer và Scroll Behavior hoạt động đúng theo từng Workspace.
- Preferences được lưu và cô lập theo User/Tenant.
- Không xảy ra rò rỉ cấu hình giữa các tài khoản.
- Không làm mất dữ liệu đang nhập khi thay đổi Appearance.
- Semantic Status Colors được bảo vệ.
- Buyer Portal và Supplier Portal sử dụng chung tiêu chuẩn.
- Toàn bộ Table Instance đã được kiểm kê và xử lý migration hoặc có ngoại lệ được xác định rõ.
- Không ảnh hưởng nghiệp vụ hiện tại.

Ưu tiên hoàn thiện thực tế, khả năng sử dụng, tính nhất quán, khả năng cá nhân hóa và maintainability.

Không dừng lại ở việc audit, lập kế hoạch hoặc đưa ra đề xuất kiến trúc. Thực hiện các thay đổi cần thiết trên source code hiện tại và báo cáo trung thực những phần đã hoàn thành hoặc chưa hoàn thành.
