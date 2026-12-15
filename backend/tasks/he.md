
# Global Frontend Performance Optimization, Rendering Efficiency & UI Responsiveness

## 1. Objective

Thực hiện audit và tối ưu toàn bộ hiệu suất Frontend của dự án PMS, tập trung vào khả năng xử lý dữ liệu lớn, tốc độ rendering, độ mượt khi tương tác và khả năng phản hồi của giao diện.

Hiện tại, một số màn hình có API Response Time dưới 1 giây nhưng giao diện vẫn xuất hiện hiện tượng giật, khựng, chậm phản hồi hoặc mất nhiều thời gian để hiển thị dữ liệu.

Yêu cầu phân tích và xử lý nguyên nhân thực tế trên toàn bộ Frontend Rendering Lifecycle.

Không chỉ tối ưu API Response Time hoặc bổ sung Loading Indicator để che giấu vấn đề hiệu suất.

Áp dụng đồng bộ trên Buyer Portal và Supplier Portal.

## 2. Existing Architecture

Review và tận dụng kiến trúc hiện tại:

- React 19.
- TypeScript.
- Vite.
- Ant Design 5.
- React Router.
- Redux Toolkit.
- RTK Query.
- EnterpriseTable.
- Shared Workspace Layout.
- Global Theme Provider.
- User Preferences.
- Existing Lazy Loading & Skeleton Components.

Không thay đổi framework hoặc xây dựng lại kiến trúc toàn bộ dự án nếu không cần thiết.

## 3. Global Performance Audit

Thực hiện audit toàn bộ source code và runtime behavior.

Sử dụng:

- React DevTools Profiler.
- Chrome DevTools Performance.
- Chrome Memory Profiler.
- Network Profiler.
- User Timing API.
- PerformanceObserver.
- Bundle Analyzer.
- Web Vitals.

Đo lường riêng từng giai đoạn:

- User Interaction.
- API Request.
- API Response.
- JSON Parsing.
- Data Transformation.
- Redux State Update.
- React Render.
- React Commit.
- DOM Layout.
- Browser Paint.
- UI Ready.

Xác định chính xác bottleneck trước khi thực hiện tối ưu.

Không kết luận nguyên nhân chỉ dựa trên API Response Time.

## 4. Performance Baseline

Xây dựng baseline cho các màn hình và thao tác quan trọng:

- Initial Page Load.
- Route Navigation.
- Tab Switching.
- Drawer Opening.
- Modal Opening.
- Dropdown Opening.
- Table Rendering.
- Table Pagination.
- Table Filtering.
- Table Sorting.
- Row Expansion.
- Editable Table Input.
- Dashboard Rendering.
- Theme Switching.
- Appearance Customization.

Thực hiện đo với nhiều mức dữ liệu:

- 100 records.
- 500 records.
- 1,000 records.
- 5,000 records.
- 10,000 records nếu nghiệp vụ hỗ trợ.

Không bắt buộc tải toàn bộ dữ liệu về Frontend để thực hiện benchmark.

Ghi nhận baseline trước và sau khi tối ưu trong cùng điều kiện thiết bị, trình duyệt và dataset.

## 5. React Rendering Optimization

Review toàn bộ component tree.

Xử lý:

- Unnecessary Re-render.
- Parent-triggered Re-render.
- Unstable Props.
- Unstable Callback References.
- Repeated Component Mounting.
- Expensive Render Logic.
- Large Context Updates.
- Excessive State Dependencies.

Áp dụng React.memo, useMemo và useCallback tại các vị trí có lợi ích thực tế đã được xác định.

Không lạm dụng memoization cho toàn bộ component.

Tách component theo trách nhiệm và phạm vi state.

Đảm bảo một thay đổi nhỏ tại một dòng dữ liệu không làm render lại toàn bộ Table hoặc Workspace nếu không cần thiết.

Không sử dụng dynamic key khiến component bị remount ngoài chủ đích.

## 6. Redux Toolkit & RTK Query Optimization

Review toàn bộ Redux Store và RTK Query subscriptions.

Yêu cầu:

- Sử dụng granular selectors.
- Sử dụng memoized selectors khi cần thiết.
- Sử dụng selectFromResult phù hợp.
- Tránh subscribe toàn bộ Redux Slice khi chỉ cần một thuộc tính.
- Tránh lưu derived data không cần thiết.
- Tránh duplicate API data giữa Redux Slice và RTK Query Cache.
- Sử dụng normalized state cho các collection phù hợp.
- Tối ưu cache lifetime.
- Tối ưu tag invalidation.
- Hạn chế refetch không cần thiết.
- Request deduplication.
- Prefetching cho các màn hình có khả năng được truy cập tiếp theo.

Không invalidate toàn bộ domain API khi chỉ cập nhật một record.

Đảm bảo cache isolation theo User, Tenant và Session.

Không hiển thị dữ liệu của Tenant trước đó khi chuyển Tenant.

## 7. Large Dataset Processing

Review toàn bộ quá trình xử lý dữ liệu lớn trên Frontend.

Xác định các thao tác:

- Sorting.
- Filtering.
- Grouping.
- Aggregation.
- Mapping.
- Flattening.
- Tree Transformation.
- Financial Calculation.
- Chart Data Preparation.

Không thực hiện các phép tính nặng lặp lại trong JSX hoặc Table Cell Renderer.

Không xử lý lại toàn bộ dataset khi chỉ thay đổi một record nếu có thể cập nhật incremental.

Đối với dữ liệu lớn:

- Ưu tiên Server-side Pagination.
- Server-side Filtering.
- Server-side Sorting.
- Server-side Aggregation.
- Lazy-load detail data.
- Progressive Data Loading.

Chỉ tải các field cần thiết cho từng màn hình.

Tách List API và Detail API nếu payload hiện tại quá lớn.

Không trả toàn bộ nested relations nếu màn hình chưa cần sử dụng.

## 8. EnterpriseTable Performance Optimization

Tích hợp tối ưu hiệu suất vào EnterpriseTable Framework hiện tại.

Review tất cả:

- Standard Table.
- Editable Table.
- Expandable Table.
- Nested Table.
- Grouped Column Table.
- Financial Table.
- Selection Table.
- Dashboard Table.

Yêu cầu:

- Stable Row Keys.
- Stable Column Definitions.
- Optimized Cell Rendering.
- Selective Cell Updates.
- Memoized Derived Columns.
- Lazy-load Expanded Rows.
- Efficient Row Selection.
- Server-side Pagination.
- Internal Workspace Scroll.

Sử dụng shouldCellUpdate khi phù hợp và đảm bảo không làm dữ liệu cell bị stale.

Không tạo Tooltip, Dropdown, Modal hoặc các component nặng cho từng cell nếu không cần thiết.

Chỉ mount các interactive component phức tạp khi người dùng thực sự sử dụng.

Không làm mất trạng thái sorting, filtering, pagination hoặc selection khi cập nhật dữ liệu.

## 9. Virtualization Strategy

Bổ sung Virtual Scroll cho các bảng và danh sách có lượng dữ liệu lớn.

Ưu tiên khả năng virtualization có sẵn của Ant Design nếu đáp ứng yêu cầu.

Chỉ bổ sung thư viện bên ngoài khi có lý do kỹ thuật rõ ràng.

Hỗ trợ:

- Row Virtualization.
- List Virtualization.
- Configurable Overscan nếu được hỗ trợ.
- Dynamic Row Height nếu tương thích.
- Fixed Columns.
- Sticky Header.

Đánh giá riêng khả năng tương thích với:

- Expandable Rows.
- Nested Tables.
- Grouped Headers.
- Editable Cells.
- Row Selection.
- Summary Rows.
- Merged Cells.

Không bật Virtual Scroll hàng loạt cho toàn bộ hệ thống.

Không làm mất dữ liệu đang nhập khi row bị unmount khỏi viewport.

Virtualization không thay thế Server-side Pagination.

## 10. Editable Table Optimization

Tối ưu các màn hình nhập liệu có nhiều dòng và nhiều cột.

Đặc biệt:

- RFQ Supplier Response.
- Buyer Quotation Entry.
- Negotiation.
- PR Item Entry.
- PO Item Entry.
- Budget Allocation.
- Master Data Import Preview.

Yêu cầu:

- Chỉnh sửa một cell không làm render lại toàn bộ bảng.
- Không gọi API trên mỗi lần nhập ký tự nếu nghiệp vụ không yêu cầu.
- Tách draft input state khỏi server state.
- Tối ưu validation theo cell hoặc row.
- Tối ưu dependent calculations.
- Giữ nguyên dữ liệu khi cuộn bảng.
- Giữ focus khi cập nhật state.
- Không làm mất dữ liệu khi chuyển Table View và Detail View.

Chỉ tính toán lại các giá trị phụ thuộc thực sự bị ảnh hưởng.

Không trì hoãn các validation bắt buộc tại thời điểm Save hoặc Submit.

## 11. Non-blocking UI & React Concurrent Features

Sử dụng các khả năng phù hợp của React 19:

- startTransition.
- useTransition.
- useDeferredValue.
- Suspense tại các boundary phù hợp.

Áp dụng cho các cập nhật không khẩn cấp:

- Large Table Filtering.
- Search Results Rendering.
- View Mode Switching.
- Heavy Tab Content.
- Chart Data Updates.

Ưu tiên phản hồi tức thì đối với:

- Click.
- Input.
- Checkbox.
- Keyboard Interaction.
- Drawer Opening.
- Modal Opening.

Không sử dụng Transition để trì hoãn cập nhật input state trực tiếp.

Không xem React Transition là giải pháp thay thế cho việc tối ưu thuật toán xử lý dữ liệu.

## 12. Web Worker Strategy

Review các tác vụ CPU-intensive đang chạy trên Main Thread.

Cân nhắc sử dụng Web Worker cho:

- Large Excel Parsing.
- Large Dataset Transformation.
- Complex Data Aggregation.
- Heavy Financial Calculations phục vụ preview.
- Import File Validation.
- Large Export Preparation nếu phù hợp.

Chỉ chuyển tác vụ sang Worker khi profiling xác nhận có lợi ích.

Đánh giá chi phí serialization và truyền dữ liệu giữa Main Thread và Worker.

Hỗ trợ progress reporting, cancellation và error handling.

Không chuyển business validation hoặc financial calculation có tính quyết định từ Backend sang Frontend.

Backend vẫn là nguồn dữ liệu và kết quả nghiệp vụ chính thức.

## 13. Drawer & Modal Responsiveness

Review toàn bộ Drawer và Modal hiện tại.

Khắc phục hiện tượng mở Drawer hoặc Modal bị khựng do mount đồng thời nhiều component.

Yêu cầu:

- Hiển thị container ngay khi người dùng thao tác.
- Hiển thị Skeleton tại vùng nội dung đang tải.
- Lazy-load heavy content.
- Không mount toàn bộ nested form trước khi cần thiết.
- Không tải dữ liệu của tất cả tab khi mở Drawer.
- Chỉ giữ mounted content khi có lợi ích rõ ràng.
- Không làm mất form draft khi đóng/mở nếu nghiệp vụ yêu cầu giữ dữ liệu.

Tối ưu animation và tránh layout recalculation liên tục.

Không chờ tất cả API hoàn thành mới bắt đầu hiển thị Drawer.

## 14. Tab Switching & Route Navigation

Review toàn bộ RFQ Detail Tabs, Workspace Tabs và Navigation.

Yêu cầu:

- Tab selection phản hồi ngay lập tức.
- Lazy-load tab content phù hợp.
- Không mount toàn bộ tab content cùng lúc.
- Tái sử dụng dữ liệu đã cache.
- Không refetch toàn bộ RFQ Detail khi chuyển tab.
- Giữ filter và pagination state khi quay lại tab nếu phù hợp.
- Prefetch tab có khả năng được truy cập tiếp theo.
- Hạn chế remount component không cần thiết.

Review React Router lazyNamed() và Skeleton hiện tại.

Không reload toàn bộ application khi điều hướng giữa các module.

## 15. Dashboard & Chart Optimization

Review tất cả Dashboard và Chart Components.

Yêu cầu:

- Không render toàn bộ chart ngoài viewport nếu không cần thiết.
- Lazy-load heavy chart libraries.
- Tối ưu chart data transformation.
- Giới hạn số lượng data points theo ngữ cảnh.
- Sử dụng aggregated data từ Backend.
- Hạn chế chart animation với dataset lớn.
- Không recreate chart instance khi chỉ cập nhật một phần dữ liệu.
- Không render lại tất cả chart khi thay đổi một filter không liên quan.

Đảm bảo dữ liệu tổng hợp không làm sai lệch kết quả tài chính hoặc nghiệp vụ.

## 16. DOM, CSS & Browser Rendering Optimization

Review:

- DOM Size.
- Layout Thrashing.
- Forced Synchronous Layout.
- Style Recalculation.
- Excessive Repaint.
- Large CSS Selectors.
- ResizeObserver.
- Scroll Event Listeners.
- Animation Performance.

Yêu cầu:

- Hạn chế đọc và ghi DOM layout xen kẽ liên tục.
- Batch DOM measurements khi phù hợp.
- Sử dụng requestAnimationFrame cho cập nhật hình ảnh phù hợp.
- Tối ưu ResizeObserver callbacks.
- Cleanup event listeners.
- Hạn chế nested scroll containers.
- Không sử dụng animation gây layout recalculation trên nhiều phần tử.

Ưu tiên transform và opacity cho animation phù hợp.

Không lạm dụng will-change gây tăng bộ nhớ trình duyệt.

## 17. Global Theme & Appearance Performance

Tích hợp với task Global Table Appearance Customization.

Review:

- ConfigProvider.
- Global Theme Context.
- preferencesSlice.ts.
- antd-theme.ts.
- EnterpriseTable.
- PreferencesDrawer.

Đảm bảo:

- Thay đổi màu bảng không gọi lại Business API.
- Không remount toàn bộ application.
- Không reset Table State.
- Không mất dữ liệu đang nhập.
- Không render lại các component không phụ thuộc cấu hình thay đổi nếu có thể tránh.
- Tối ưu dynamic theme tokens.
- Memoize theme configuration phù hợp.
- Sử dụng centralized CSS variables cho các thuộc tính trình bày phù hợp.
- Tối ưu Color Picker Live Preview.
- Debounce hoặc throttle thao tác lưu preferences liên tục.

Không tạo nhiều Theme Provider lồng nhau không cần thiết.

## 18. Bundle Size & Code Splitting

Review Vite Production Bundle.

Xác định:

- Large Dependencies.
- Duplicate Dependencies.
- Unused Dependencies.
- Heavy Shared Imports.
- Large Route Chunks.
- Chart Libraries.
- Excel Processing Libraries.
- Icon Libraries.

Tối ưu:

- Route-based Code Splitting.
- Feature-based Lazy Loading.
- Dynamic Imports.
- Tree Shaking.
- Shared Chunk Strategy.
- Lazy-load Excel Import/Export modules.
- Lazy-load Chart modules khi phù hợp.

Không tải các module nặng tại Application Startup nếu người dùng chưa sử dụng.

Đánh giá hiệu quả trên production build, không chỉ dựa vào Vite Development Server.

Không chia chunk quá nhỏ gây phát sinh quá nhiều network requests.

## 19. Loading & Perceived Performance

Chuẩn hóa trải nghiệm loading trên toàn hệ thống.

Phân biệt:

- Initial Page Loading.
- Background Refetching.
- Table Loading.
- Inline Loading.
- Section Loading.
- Action Loading.
- Progressive Loading.

Yêu cầu:

- Không block toàn bộ màn hình khi chỉ một section đang tải.
- Không sử dụng Full-screen Spinner cho mọi API request.
- Giữ dữ liệu hiện tại trong background refetch khi phù hợp.
- Không hiển thị dữ liệu cũ dưới filter mới gây hiểu nhầm.
- Sử dụng Skeleton đúng kích thước nội dung.
- Hạn chế Layout Shift.
- Không nhấp nháy Loading State khi API phản hồi nhanh.

Không sử dụng artificial delay để tạo cảm giác animation mượt.

Không dùng Optimistic Update cho các nghiệp vụ tài chính hoặc phê duyệt nếu chưa có cơ chế rollback và xác nhận phù hợp.

## 20. Memory Management

Review các vấn đề có thể khiến hệ thống chậm dần sau thời gian sử dụng.

Kiểm tra:

- Memory Leak.
- Detached DOM Nodes.
- Unreleased Event Listeners.
- Unreleased Timers.
- Unreleased Observers.
- Unreleased Web Workers.
- Unreleased Chart Instances.
- Large In-memory Dataset.
- Unbounded Cache.
- Retained Form State.
- Object URLs.

Đảm bảo cleanup khi component unmount hoặc session thay đổi.

Không giữ toàn bộ dữ liệu của tất cả module trong bộ nhớ vô thời hạn.

## 21. Performance Monitoring

Bổ sung cơ chế đo lường Frontend Performance phù hợp với kiến trúc hiện tại.

Theo dõi:

- Interaction to Next Paint.
- Largest Contentful Paint.
- Cumulative Layout Shift.
- Long Tasks.
- Route Navigation Duration.
- API Duration.
- Data Processing Duration.
- React Rendering Duration.
- Table Ready Duration.
- Drawer Open Duration.

Hỗ trợ Performance Debug Mode trong môi trường Development nếu phù hợp.

Không ghi dữ liệu nhạy cảm, access token, thông tin Supplier hoặc dữ liệu tài chính vào performance logs.

Không tạo overhead đáng kể trong Production.

## 22. Performance Targets

Sử dụng các chỉ số sau làm mục tiêu tối ưu ban đầu:

- INP: tối đa 200ms tại percentile 75.
- LCP: tối đa 2.5 giây tại percentile 75.
- CLS: tối đa 0.1 tại percentile 75.
- Immediate Interaction Feedback: mục tiêu dưới 100ms.
- Cached Tab Switching: mục tiêu dưới 200ms.
- Drawer/Modal Initial Visual Feedback: mục tiêu dưới 100ms.
- Table Rendering sau khi nhận dữ liệu: mục tiêu dưới 200ms đối với bảng thông thường.
- Smooth Scrolling: hướng đến 60 FPS trên thiết bị tham chiếu phù hợp.
- Hạn chế Main Thread Tasks kéo dài trên 50ms.

Các mục tiêu nội bộ phải được đánh giá theo dataset, thiết bị, browser và độ phức tạp của từng màn hình.

Không hardcode timeout hoặc bỏ qua dữ liệu để đạt chỉ số.

Không báo đạt mục tiêu nếu chưa có kết quả đo thực tế.

## 23. Global Scope

Rà soát toàn bộ Buyer Portal và Supplier Portal:

- Dashboard.
- Purchase Requisition.
- RFQ.
- Supplier Management.
- Supplier Response.
- Quotation.
- Negotiation History.
- Evaluation.
- Award.
- Purchase Order.
- Budget Management.
- Budget Ledger.
- Approval Workflow.
- Cancellation Workflow.
- Master Data.
- Notification Center.
- Import/Export.
- Appearance Settings.
- Shared Components.
- Các module hiện có khác.

Ưu tiên các màn hình có nhiều dữ liệu, Editable Table, nhiều tab, nhiều chart và nested components.

## 24. Implementation Strategy

Phase 1 – Performance Audit & Baseline.

Phase 2 – Resolve Main Thread Bottlenecks.

Phase 3 – React Rendering & State Optimization.

Phase 4 – EnterpriseTable & Large Dataset Optimization.

Phase 5 – Drawer, Modal, Tab & Navigation Optimization.

Phase 6 – RTK Query Cache & Data Loading Optimization.

Phase 7 – Dashboard, Bundle & Memory Optimization.

Phase 8 – Global Performance Review.

Thực hiện theo mức độ ảnh hưởng thực tế được xác định từ profiling.

Không áp dụng tất cả kỹ thuật tối ưu một cách máy móc.

## 25. Implementation Completion Report

Sau khi triển khai, cung cấp báo cáo:

- Danh sách màn hình đã audit.
- Danh sách bottleneck đã xác định.
- Root Cause của từng vấn đề.
- Baseline Performance.
- Optimized Performance.
- Mức cải thiện theo từng chỉ số.
- Số lần React Re-render trước và sau.
- Main Thread Blocking Duration trước và sau.
- DOM Size trước và sau.
- Bundle Size trước và sau.
- Memory Usage trước và sau.
- Danh sách component đã tối ưu.
- Danh sách file đã thay đổi.
- Các vấn đề chưa xử lý.
- Các giới hạn kỹ thuật còn tồn tại.

Phân biệt rõ kết quả đo thực tế và kết quả kỳ vọng.

## 26. Definition of Done

Task chỉ được xem là hoàn thành khi:

- Các nguyên nhân gây UI giật, khựng đã được xác định bằng profiling.
- Các bottleneck ưu tiên cao đã được xử lý.
- Thao tác mở Drawer, Modal và chuyển Tab phản hồi nhanh hơn.
- Table xử lý dữ liệu lớn hiệu quả hơn.
- Editable Table không render lại toàn bộ không cần thiết.
- Cuộn bảng và chuyển trang mượt hơn.
- Main Thread Blocking được giảm.
- RTK Query không phát sinh refetch không cần thiết.
- Theme và Appearance Customization không gây remount toàn bộ ứng dụng.
- Không làm mất dữ liệu đang nhập.
- Không ảnh hưởng tính chính xác của nghiệp vụ.
- Có báo cáo so sánh Performance Before/After.

Không dừng lại ở việc audit hoặc đề xuất giải pháp.

Thực hiện tối ưu trực tiếp trên source code hiện tại, đo lường kết quả và báo cáo trung thực các phần đã hoàn thành hoặc chưa hoàn thành.

Ưu tiên Responsiveness, Rendering Efficiency, Data Scalability, Smooth Interaction, Memory Efficiency và Maintainability.
