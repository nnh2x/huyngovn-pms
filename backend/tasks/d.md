
# Implement Enterprise Dynamic Information Request & Survey Management

## 1. Objective

Phân tích toàn bộ source code dự án PMS hiện tại và triển khai module mới **Information & Survey Management**, phục vụ việc khởi tạo biểu mẫu động, yêu cầu khai báo thông tin, thu thập chứng từ, khảo sát nhu cầu mua hàng trong tương lai và đánh giá kết quả.

Module phải được thiết kế theo tiêu chuẩn Enterprise, có khả năng mở rộng, tái sử dụng và không ảnh hưởng đến các nghiệp vụ Procurement, Finance, Master Data hiện tại.

Xây dựng một Dynamic Form Engine dùng chung cho toàn bộ module.

Không hardcode biểu mẫu theo từng nghiệp vụ. Không yêu cầu Developer thay đổi source code hoặc database schema mỗi khi người dùng muốn tạo một biểu mẫu mới.

Triển khai đầy đủ Full-stack, không chỉ dừng lại ở việc phân tích, lập kế hoạch hoặc tạo mock UI.

### Project Constraints

- Dự án hiện tại chưa có hệ thống RBAC hoặc Permission Management hoàn chỉnh.
- Không triển khai hệ thống phân quyền mới trong phạm vi module này.
- Tái sử dụng Authentication, Session, Tenant Context và Portal Architecture hiện tại.
- Không xây dựng Test Plan, Test Cases, Acceptance Criteria hoặc Automated Test Suite.
- Không thay đổi technology stack hiện tại.
- Không refactor các module ngoài phạm vi nếu không thực sự cần thiết.

## 2. Navigation & SubMenu

Bổ sung nhóm menu **Information & Survey** vào hệ thống navigation hiện tại, bao gồm:

- Overview
- Template Management
- Information Requests
- Surveys
- My Assignments
- Response & Analytics

Yêu cầu:

- Sử dụng icon phù hợp với từng chức năng.
- Tích hợp routing, breadcrumb và lazy loading.
- Tích hợp vào navigation configuration hiện tại.
- Hiển thị số lượng assignment chưa phản hồi khi phù hợp.
- Phân biệt menu giữa Buyer Portal và Supplier Portal theo cơ chế portal hiện tại.
- Không phụ thuộc vào Role hoặc Permission Management.
- Không tạo App Shell hoặc Design System mới.
- Đảm bảo giao diện nhất quán với các module PMS hiện tại.

## 3. Business Scope

Hệ thống phải hỗ trợ các loại nghiệp vụ sau.

### 3.1. Information Request (RFI)

Yêu cầu Supplier, User, Team hoặc Department cung cấp thông tin, trả lời câu hỏi và bổ sung chứng từ.

Ví dụ:

- Item A cần bổ sung hồ sơ năng lực sản xuất.
- Supplier cần cung cấp chứng nhận ISO.
- Yêu cầu cung cấp thông số kỹ thuật của sản phẩm.
- Yêu cầu cung cấp tài liệu kiểm định chất lượng.
- Yêu cầu khai báo công suất sản xuất.
- Yêu cầu cung cấp thông tin về thời gian giao hàng.
- Yêu cầu bổ sung file Excel, PDF, Word hoặc hình ảnh.

Cho phép gửi cùng một yêu cầu đến nhiều Supplier để thu thập và so sánh kết quả.

### 3.2. Demand Survey

Khảo sát nhu cầu mua hàng trong tương lai của User, Team hoặc Department.

Ví dụ:

- Khảo sát nhu cầu mua laptop trong quý tiếp theo.
- Khảo sát nhu cầu nguyên vật liệu trong 6 tháng tới.
- Khảo sát nhu cầu đầu tư thiết bị sản xuất.
- Khảo sát nhu cầu mua văn phòng phẩm.
- Khảo sát số lượng, thời điểm cần hàng và chi phí dự kiến.

Cho phép người dùng khai báo Item đã tồn tại trong Master Data hoặc mô tả nhu cầu đối với Item chưa tồn tại.

Đây chỉ là nhu cầu dự kiến, chưa phải Purchase Requisition và chưa phát sinh giao dịch ngân sách.

### 3.3. Market Survey

Khảo sát thông tin thị trường:

- Giá tham khảo.
- Nhà cung cấp tiềm năng.
- Sản phẩm thay thế.
- Khả năng cung ứng.
- Xu hướng thị trường.
- Thời gian giao hàng dự kiến.
- Điều kiện thương mại tham khảo.

Market Survey không phải RFQ và không được tự động tạo giao dịch mua hàng.

### 3.4. Supplier Assessment

Thu thập thông tin và đánh giá năng lực nhà cung cấp:

- Năng lực sản xuất.
- Năng lực tài chính.
- Chứng nhận chất lượng.
- Hồ sơ pháp lý.
- Khả năng giao hàng.
- Mức độ tuân thủ.
- Chính sách bảo hành.
- Rủi ro nhà cung cấp.

### 3.5. General Survey

Cho phép tạo khảo sát một vấn đề bất kỳ trong doanh nghiệp.

Không bắt buộc liên kết Item, Supplier, PR, RFQ hoặc PO.

Hỗ trợ khảo sát nội bộ, thu thập ý kiến, đánh giá dịch vụ và các nhu cầu nghiệp vụ khác.

## 4. Dynamic Template Builder

Xây dựng màn hình Template Builder chuyên nghiệp, trực quan, hỗ trợ drag-and-drop.

Layout gồm ba khu vực:

- Left Panel: Danh sách field types có thể sử dụng.
- Center Panel: Form Canvas, hiển thị section và câu hỏi.
- Right Panel: Cấu hình field hoặc section đang được lựa chọn.

### 4.1. Supported Field Types

Hỗ trợ các loại field:

- Short Text
- Long Text
- Rich Text
- Number
- Currency
- Percentage
- Single Choice
- Multiple Choice
- Dropdown
- Checkbox
- Yes/No
- Date
- Date Range
- File Upload
- Image Upload
- Rating
- Item Selector
- Supplier Selector
- User Selector
- Department Selector
- Organization Unit Selector
- Cost Center Selector
- Dynamic Table
- Repeatable Section
- Section Header
- Instruction Text

Dynamic Table cho phép người tạo template tự định nghĩa các cột, kiểu dữ liệu, validation và số dòng.

Repeatable Section cho phép người phản hồi thêm nhiều nhóm dữ liệu có cùng cấu trúc.

Ví dụ: khai báo nhiều nhà máy, nhiều Item, nhiều chứng nhận hoặc nhiều địa điểm giao hàng.

### 4.2. Field Configuration

Mỗi field cần hỗ trợ cấu hình:

- Label.
- Field Key.
- Description.
- Placeholder.
- Default Value.
- Required/Optional.
- Read-only.
- Validation Rules.
- Minimum/Maximum Value.
- Minimum/Maximum Length.
- Allowed File Types.
- Maximum File Size.
- Maximum Number of Attachments.
- Display Order.
- Conditional Visibility.
- Conditional Required.
- Scoring.
- Weight.
- Master Data Reference.
- Multiple Selection khi phù hợp.

Field Key phải ổn định trong phạm vi template version.

Hỗ trợ thêm, sửa, xóa, duplicate và reorder field hoặc section.

### 4.3. Conditional Logic

Xây dựng Conditional Logic Engine cho phép người dùng cấu hình điều kiện mà không cần viết code.

Ví dụ:

- Nếu trả lời Yes, hiển thị field yêu cầu upload chứng từ.
- Nếu số lượng lớn hơn 100, yêu cầu giải trình bổ sung.
- Nếu chọn một loại Item nhất định, hiển thị nhóm câu hỏi tương ứng.
- Nếu không có chứng nhận ISO, yêu cầu khai báo lý do.
- Nếu chọn Other, hiển thị ô nhập thông tin bổ sung.

Hỗ trợ các operator:

- Equals.
- Not Equals.
- Contains.
- Greater Than.
- Greater Than or Equal.
- Less Than.
- Less Than or Equal.
- Is Empty.
- Is Not Empty.
- In.
- Not In.

Hỗ trợ kết hợp nhiều điều kiện AND/OR.

Phải ngăn chặn circular dependencies giữa các field.

Các điều kiện phải được xử lý nhất quán tại Frontend và Backend.

Định nghĩa rõ cách xử lý giá trị của field bị ẩn bởi conditional logic, đảm bảo không phát sinh dữ liệu sai hoặc validation không phù hợp.

Không sử dụng eval hoặc thực thi JavaScript tùy ý từ cấu hình template.

### 4.4. Template Preview

Cho phép Preview biểu mẫu trước khi Publish.

Preview phải sử dụng cùng Dynamic Form Renderer với màn hình Response thực tế.

Không xây dựng hai cơ chế render biểu mẫu riêng biệt.

Hỗ trợ Preview conditional logic, validation và responsive layout.

## 5. Template Management & Versioning

Mỗi template cần có các thông tin:

- Template Code.
- Template Name.
- Description.
- Template Type.
- Category.
- Target Type.
- Owner.
- Version.
- Status.
- Created By.
- Created At.
- Updated By.
- Updated At.
- Published By.
- Published At.

Template lifecycle:

Draft → Published → Archived

Business Rules:

- Chỉ Draft template được chỉnh sửa trực tiếp.
- Published template phải immutable.
- Khi chỉnh sửa Published template, tạo version mới.
- Request đã phát hành phải tham chiếu chính xác template version được sử dụng.
- Không làm thay đổi response lịch sử khi template được cập nhật.
- Không hard delete template đã được sử dụng.
- Archived template không được sử dụng để tạo request mới.
- Các request hiện tại vẫn hoạt động với template version đã được tham chiếu.
- Template Version phải lưu đầy đủ schema, field configuration, conditional logic và scoring configuration.

Hỗ trợ các action:

- Create.
- Edit.
- Clone.
- Preview.
- Publish.
- Archive.
- Create New Version.
- View Version History.

Template Management List cần hiển thị:

- Template Code.
- Template Name.
- Type.
- Version.
- Number of Fields.
- Number of Requests.
- Owner.
- Status.
- Last Updated.
- Action.

## 6. Information Request & Survey Creation

Cho phép người dùng tạo Request hoặc Survey từ template đã Publish.

Information Request và Survey sử dụng chung Dynamic Form Engine, Request Engine và Response Engine.

Chỉ tách biệt về loại nghiệp vụ, mục đích, đối tượng nhận, cấu hình và màn hình tổng hợp.

### 6.1. Request Information

Thông tin khởi tạo:

- Request Code.
- Request Title.
- Request Type.
- Template Version.
- Description.
- Purpose.
- Priority.
- Owner.
- Start Date.
- Due Date.
- Target Audience.
- Related Items.
- Related Suppliers.
- Related Departments.
- Related Cost Centers.
- Reviewers.
- Supporting Attachments.
- Reminder Configuration.

### 6.2. Target Audience

Hỗ trợ gửi yêu cầu đến:

- Individual User.
- Multiple Users.
- Team.
- Department.
- Organization Unit.
- Single Supplier.
- Multiple Suppliers.

Cho phép chọn nhiều đối tượng cùng lúc.

Cho phép tìm kiếm, filter và bulk selection.

Hiển thị danh sách người nhận dự kiến trước khi Publish.

Không bắt buộc liên kết Item hoặc Supplier đối với General Survey.

Đối với Team hoặc Department, sử dụng dữ liệu membership hiện tại nếu hệ thống đã có.

Nếu chưa có cơ chế xác định thành viên hoặc người đại diện hợp lệ, yêu cầu người tạo request chỉ định User cụ thể làm respondent.

Không tự xây dựng Organization Management hoặc Team Management mới ngoài phạm vi module.

### 6.3. Response Scope

Cho phép cấu hình phạm vi phản hồi:

- Một response cho mỗi User.
- Một response cho mỗi Department.
- Một response cho mỗi Team.
- Một response cho mỗi Supplier.
- Một response cho mỗi Supplier và Item.
- Nhiều response khi nghiệp vụ cho phép.

Phải ngăn chặn duplicate assignment ngoài cấu hình cho phép.

Nếu một User thuộc nhiều nhóm được lựa chọn, cần xử lý duplicate theo response scope đã cấu hình.

Lưu snapshot đối tượng được phân công tại thời điểm phát hành để tránh thay đổi ngoài ý muốn khi Organization Master Data được cập nhật.

### 6.4. Request Actions

Hỗ trợ:

- Save Draft.
- Preview.
- Publish.
- Duplicate.
- Cancel.
- Close.
- Extend Deadline.
- Send Reminder.
- Add Recipients.
- View Responses.
- Export Results.

Sau khi Publish, không cho phép thay đổi template version của request.

Các thay đổi về deadline, recipient hoặc cấu hình được phép phải lưu activity history.

Không được làm mất response đã tồn tại.

## 7. Response Management

Xây dựng màn hình My Assignments để người dùng xem các yêu cầu được phân công.

Hỗ trợ các nhóm:

- Pending.
- In Progress.
- Submitted.
- Revision Required.
- Completed.
- Overdue.

Mỗi assignment hiển thị:

- Request Code.
- Request Title.
- Request Type.
- Requested By.
- Related Item.
- Related Supplier.
- Start Date.
- Due Date.
- Response Progress.
- Status.
- Action.

### 7.1. Dynamic Response Form

Response Form phải được render động dựa trên template version.

Hỗ trợ:

- Save Draft.
- Auto-save khi phù hợp.
- Resume Response.
- Upload nhiều chứng từ.
- Preview Attachment.
- Download Attachment.
- Remove Attachment khi được phép.
- Preview Response.
- Submit Response.
- Resubmit Response.
- View Response History.

Hiển thị tiến độ hoàn thành dựa trên các required field đang có hiệu lực.

Hỗ trợ điều hướng giữa các section đối với biểu mẫu dài.

Validate dữ liệu tại cả Frontend và Backend.

Không tin tưởng validation từ Frontend.

Sau khi Submit, response không được chỉnh sửa trực tiếp, trừ khi reviewer yêu cầu revision hoặc nghiệp vụ cho phép tạo response version mới.

Auto-save không được ghi đè response đã Submit hoặc phiên bản mới hơn.

### 7.2. Supplier Portal

Supplier có thể:

- Xem yêu cầu được gửi cho mình.
- Xem Item liên quan.
- Khai báo thông tin.
- Upload chứng từ.
- Save Draft.
- Submit Response.
- Xem feedback được gửi cho Supplier.
- Bổ sung thông tin khi được yêu cầu.
- Xem lịch sử phản hồi của mình.

Supplier không được xem response của Supplier khác.

Supplier không được xem internal comments hoặc internal scoring nếu các dữ liệu này không được công bố.

Tích hợp vào Supplier Portal hiện tại, không xây dựng portal mới.

## 8. Review & Evaluation Workflow

Reviewer có thể:

- Xem toàn bộ response được phân công.
- Xem câu trả lời theo từng section.
- Preview và download chứng từ.
- Comment theo từng field.
- Comment tổng thể.
- Request Revision.
- Accept Response.
- Reject Response.
- Đánh giá điểm số.
- So sánh response giữa các Supplier hoặc Department trong phạm vi request được quản lý.

Khi Request Revision:

- Bắt buộc nhập nội dung yêu cầu bổ sung.
- Có thể chỉ định field cần chỉnh sửa.
- Gửi notification đến respondent.
- Lưu response version trước đó.
- Hiển thị sự khác biệt giữa các version.

Quản lý đầy đủ revision history, reviewer, timestamp và lý do thay đổi.

Phân biệt internal comment và respondent-visible feedback.

### 8.1. Request Lifecycle

Draft → Open → In Progress → Under Review → Completed → Closed

Hỗ trợ Cancelled khi phù hợp.

### 8.2. Response Lifecycle

Pending → Draft → Submitted → Accepted/Rejected

Submitted → Revision Required → Draft → Submitted

Overdue là trạng thái thời hạn được tính toán, không thay thế lifecycle status.

Request status cần phản ánh đúng tiến độ của các assignment và response.

Định nghĩa rõ điều kiện chuyển trạng thái tại Backend.

Không cho phép Frontend tự quyết định trạng thái nghiệp vụ.

### 8.3. Scoring & Evaluation

Hỗ trợ cấu hình điểm số và trọng số tại template.

Cho phép:

- Automatic Scoring đối với câu hỏi có quy tắc chấm điểm.
- Manual Scoring đối với câu hỏi định tính.
- Weighted Score.
- Section Score.
- Total Score.
- Reviewer Comments.

Không bắt buộc scoring đối với mọi loại survey.

Định nghĩa rõ cách xử lý câu hỏi không áp dụng, câu hỏi bị ẩn và câu hỏi chưa có điểm.

## 9. Response Comparison & Analytics

Xây dựng màn hình Overview và Response & Analytics chuyên nghiệp.

### 9.1. Overview Dashboard

Hiển thị:

- Total Templates.
- Active Requests.
- Active Surveys.
- Total Assignments.
- Pending Responses.
- Submitted Responses.
- Overdue Responses.
- Completed Requests.
- Response Rate.
- Average Completion Time.
- Requests by Type.
- Response by Department.
- Response by Supplier.

Hỗ trợ filter theo thời gian, request type, department, supplier, item và status.

Dashboard sử dụng dữ liệu thực tế từ Backend.

Chỉ tổng hợp dữ liệu thuộc tenant và phạm vi truy cập nghiệp vụ hiện tại của người dùng.

### 9.2. Supplier Comparison

Đối với Information Request và Supplier Assessment, hỗ trợ Comparison Matrix:

- Mỗi Supplier là một đối tượng so sánh.
- Mỗi câu hỏi hoặc tiêu chí là một dòng.
- Hiển thị câu trả lời tương ứng.
- Highlight khác biệt.
- Hiển thị chứng từ đã cung cấp hoặc còn thiếu.
- Hiển thị điểm đánh giá và trọng số.
- Hiển thị reviewer comments phù hợp với phạm vi truy cập.
- Cho phép filter các tiêu chí cần so sánh.

Đối với số lượng Supplier lớn, hỗ trợ lựa chọn Supplier cần so sánh và horizontal scrolling.

Không render toàn bộ dữ liệu lớn cùng lúc nếu ảnh hưởng hiệu năng.

### 9.3. Demand Consolidation

Đối với Demand Survey, cho phép tổng hợp nhu cầu theo:

- Item.
- Item Category.
- Department.
- Team.
- Cost Center.
- Expected Purchase Period.
- Priority.
- Quantity.
- Unit of Measure.
- Currency.
- Estimated Unit Price.
- Estimated Total Amount.

Hỗ trợ:

- Tổng hợp nhu cầu trùng Item.
- Phân nhóm theo thời gian dự kiến mua hàng.
- Xem chi tiết nhu cầu theo từng Department.
- So sánh nhu cầu giữa các phòng ban.
- Tổng hợp chi phí dự kiến.
- Drill-down từ dữ liệu tổng hợp đến response gốc.

Không tự động gộp các Item khác nhau chỉ vì tên tương tự.

Đối với Item chưa có trong Master Data, cho phép review và mapping trước khi tổng hợp chính thức.

Không cộng trực tiếp giá trị khác currency hoặc quantity khác Unit of Measure nếu chưa có quy tắc quy đổi phù hợp.

Đối với Demand Survey, cần có cấu hình semantic mapping giữa dynamic fields và các dữ liệu nghiệp vụ như Item, Quantity, Expected Date, Estimated Price, Currency và UOM.

Không hardcode tên field để thực hiện aggregation.

### 9.4. Export

Hỗ trợ:

- Export Individual Response.
- Export All Responses.
- Export Supplier Comparison.
- Export Demand Consolidation.
- Export Request Summary.
- Bulk Download Attachments.

Excel export phải được tạo từ dữ liệu thực tế.

Hỗ trợ dynamic columns dựa trên template fields.

Đối với file lớn, sử dụng background queue.

Đảm bảo export không chứa dữ liệu ngoài phạm vi truy cập của người thực hiện.

## 10. Integration with Existing PMS

Tích hợp với các domain hiện tại:

- Item Master.
- Supplier Master.
- Organization Management.
- User Management.
- Department.
- Cost Center.
- Purchase Requisition.
- RFQ.
- Supplier Portal.
- Notification.
- File Management.
- Background Jobs.
- Activity History.

Ưu tiên tái sử dụng các API, shared services và infrastructure đã có.

### 10.1. Master Data Integration

Cho phép liên kết Request và Response với Item, Supplier, User, Department và Cost Center hiện tại.

Master Data Selector phải hỗ trợ search, pagination và tenant scope.

Không load toàn bộ Master Data lên Frontend.

Lưu reference ID và snapshot thông tin cần thiết để đảm bảo traceability.

Không tự động ghi đè Master Data bằng thông tin từ response.

### 10.2. Procurement Integration

Cho phép chuyển đổi kết quả khảo sát thành nghiệp vụ tiếp theo:

- Demand Planning.
- Purchase Requisition.
- RFQ.
- Supplier Qualification.
- Supplier Profile Update.

Việc chuyển đổi phải thông qua action riêng, có xác nhận và kiểm tra điều kiện nghiệp vụ tại Backend.

Chỉ Request Owner hoặc người được chỉ định hợp lệ mới có thể thực hiện chuyển đổi.

Phải tuân thủ các điều kiện tạo chứng từ và cơ chế truy cập hiện tại của module đích.

Phải lưu source reference và ngăn chuyển đổi trùng lặp.

Nếu module đích chưa tồn tại, chỉ xây dựng integration contract phù hợp, không tự ý triển khai nghiệp vụ ngoài scope.

### 10.3. Finance Constraints

Đảm bảo:

- Survey không tự động tạo PR, RFQ hoặc PO.
- Survey không reserve budget.
- Survey không commit budget.
- Survey không consume budget.
- Survey không tạo Budget Ledger Entry.
- Survey không thay đổi Budget Availability.
- Estimated Amount chỉ phục vụ khảo sát và lập kế hoạch.

Chỉ khi nghiệp vụ mua hàng chính thức được tạo và đi qua workflow hiện tại thì mới áp dụng các quy tắc ngân sách tương ứng.

## 11. Database & Backend Architecture

Review toàn bộ database schema, entity conventions, module structure, migration history và shared services trước khi triển khai.

Đề xuất các entities:

- information_templates
- information_template_versions
- information_template_sections
- information_template_fields
- information_requests
- information_request_targets
- information_request_items
- information_responses
- information_response_versions
- information_response_answers
- information_response_attachments
- information_response_reviews
- information_response_comments
- information_request_links
- information_activity_logs

Đây là cấu trúc tham khảo.

Điều chỉnh theo architecture hiện tại, ưu tiên tái sử dụng shared entities, file management, activity history và notification services.

Không tạo thêm các bảng Role, Permission hoặc Role Permission.

### 11.1. Database Requirements

- Sử dụng PostgreSQL relational model kết hợp JSONB cho dynamic configuration và complex answers.
- Multi-tenant isolation.
- Tenant ID trên các entity thuộc phạm vi tenant.
- Foreign Keys.
- Unique Constraints.
- Database Indexes.
- Transaction Management.
- Optimistic Concurrency Control khi phù hợp.
- Idempotency cho Publish, Submit và background jobs.
- Activity History.
- Soft Delete hoặc Archive theo nghiệp vụ.
- Created By, Created At, Updated By, Updated At.
- Không sử dụng EAV thiếu kiểm soát.
- Không tạo bảng hoặc cột riêng cho từng câu hỏi động.
- Không lưu toàn bộ hệ thống vào một JSONB column duy nhất.
- Không sử dụng synchronize schema trong production.

Thiết kế schema phải hỗ trợ query, filter, aggregation và analytics hiệu quả.

Đảm bảo các thao tác liên quan đến nhiều entity được thực hiện trong transaction phù hợp.

### 11.2. Migration Requirements

- Migration phải an toàn đối với dữ liệu hiện tại.
- Không chỉnh sửa migration đã được apply.
- Không tạo trùng database function, constraint hoặc index.
- Không drop hoặc truncate bảng hiện tại ngoài scope.
- Không reset database.
- Không phá vỡ foreign key hoặc business constraints hiện tại.
- Đảm bảo migration phù hợp với TypeORM conventions của dự án.

### 11.3. Backend Requirements

Triển khai đầy đủ:

- Modules.
- Controllers.
- Services.
- Repositories.
- Entities.
- DTOs.
- Validation.
- Authentication Integration.
- Tenant Scope.
- Business Data Access Validation.
- Business Rules.
- Error Handling.
- Migration.
- Swagger Documentation.

Tuân thủ architecture và naming conventions hiện tại.

Không tạo một service quá lớn xử lý toàn bộ module.

Tách biệt trách nhiệm:

- Template Management.
- Dynamic Form Schema.
- Request Management.
- Assignment Management.
- Response Management.
- Evaluation.
- Analytics.
- Integration.
- Business Data Access.

Hỗ trợ server-side pagination, filtering, sorting và search.

Tránh N+1 queries.

Không sử dụng query lấy toàn bộ dữ liệu nếu chỉ cần summary hoặc pagination.

Không phụ thuộc vào Permission Decorator hoặc RBAC Guard chưa tồn tại.

## 12. Background Jobs & File Management

Sử dụng queue infrastructure hiện tại cho các tác vụ:

- Phát hành yêu cầu hàng loạt.
- Tạo assignment số lượng lớn.
- Gửi notification.
- Gửi reminder trước deadline.
- Xử lý attachment.
- Generate Excel Report.
- Bulk Export Responses.
- Bulk Download Attachments.
- Consolidate Survey Results khi dữ liệu lớn.

### 12.1. Job Management

Quản lý job status:

Queued → Processing → Completed/Failed

Hỗ trợ:

- Job ID.
- Job Type.
- Progress.
- Total Records.
- Processed Records.
- Success Count.
- Failed Count.
- Error Details.
- Retry.
- Started At.
- Completed At.
- Result File.
- Requested By.
- Tenant ID.

Đảm bảo retry không tạo duplicate assignment hoặc duplicate records.

Background Job phải giữ đúng tenant context và requester context.

Nếu request đã bị Cancel hoặc Close, background job phải kiểm tra trạng thái trước khi tiếp tục xử lý.

### 12.2. Background Job UI/UX

Tích hợp popup, drawer hoặc Notification Center để người dùng theo dõi tiến độ xử lý.

Người dùng không cần giữ nguyên màn hình trong khi job chạy.

Hiển thị:

- Đang chờ xử lý.
- Đang xử lý.
- Phần trăm hoàn thành.
- Số lượng record thành công.
- Số lượng record thất bại.
- Nội dung lỗi.
- Download Result.
- Retry khi phù hợp.

Không block toàn bộ giao diện khi thực hiện background job.

### 12.3. File Management

Tái sử dụng File Management Service hiện tại.

Hỗ trợ:

- Upload nhiều file.
- Preview file.
- Download file.
- File Metadata.
- File Size.
- File Type.
- Uploaded By.
- Uploaded At.
- Attachment Version.

File upload phải kiểm tra:

- MIME Type.
- Extension.
- File Size.
- Maximum File Count.
- Tenant Ownership.
- Business Data Access.
- File Content Validation khi phù hợp.

Không expose storage credentials hoặc đường dẫn file private.

File phải được liên kết chính xác với Request, Response, Response Version và Field khi phù hợp.

File download phải kiểm tra tenant và quyền truy cập dựa trên entity liên quan.

Không cho phép download file chỉ dựa trên việc biết File ID.

## 13. Frontend UI/UX Requirements

Sử dụng stack hiện tại:

- React.
- TypeScript.
- Vite.
- Ant Design.
- Redux Toolkit.
- RTK Query.
- React Router.

Tái sử dụng shared components, hooks, utilities, API infrastructure và Design System của PMS.

Áp dụng workspace patterns hiện tại:

- ListWorkspace.
- DetailWorkspace.
- FormWorkspace.

Không xây dựng UI framework riêng cho module này.

### 13.1. Enterprise Design Principles

- Giao diện hiện đại, chuyên nghiệp và nhất quán.
- Phân cấp thông tin rõ ràng.
- Hạn chế sử dụng card không cần thiết.
- Không lạm dụng border, shadow hoặc màu sắc.
- Không sử dụng khoảng trắng quá lớn.
- Sử dụng typography và spacing theo Design System.
- Phân biệt rõ Primary Action và Secondary Action.
- Sử dụng icon phù hợp.
- Hiển thị status rõ ràng.
- Không hiển thị thông tin dư thừa.
- Tối ưu thao tác khi xử lý nhiều request và response.

### 13.2. List Workspace

Các màn hình danh sách cần có:

- Page Header.
- Breadcrumb.
- Page Title.
- Primary Action.
- Summary khi cần thiết.
- Search.
- Filter.
- Data Table.
- Pagination.
- Row Actions.
- Bulk Actions khi phù hợp.

Table requirements:

- Sticky Table Header.
- Pagination cố định trong phạm vi workspace.
- Scroll dọc chỉ trong vùng nội dung table.
- Horizontal scroll khi không đủ chiều rộng.
- Không để toàn bộ page scroll vô hạn theo số lượng record.
- Fixed Action Column khi phù hợp.
- Column width hợp lý.
- Tooltip đối với nội dung bị truncate.
- Server-side pagination.
- Server-side sorting.
- Server-side filtering.
- Loading, Empty và Error States.

### 13.3. Filter Panel

Thiết kế toàn bộ vùng filter dưới dạng collapsible dropdown panel hoặc popover phù hợp với Design System.

Hỗ trợ:

- Search.
- Multiple Filters.
- Apply.
- Reset.
- Reload API.
- Active Filter Count.
- Clear Individual Filter.
- Date Range.
- Status.
- Template Type.
- Request Type.
- Department.
- Supplier.
- Item.

Không gọi API liên tục khi người dùng đang thay đổi nhiều filter chưa Apply.

Search cần debounce hợp lý.

Reset phải đưa filter về trạng thái mặc định và đồng bộ dữ liệu.

### 13.4. Detail Workspace

Request Detail nên có:

- Header.
- Request Code.
- Request Title.
- Status.
- Owner.
- Due Date.
- Primary Actions.
- Response Progress.
- Summary Information.

Sử dụng tabs phù hợp:

- Overview.
- Assignments.
- Responses.
- Comparison.
- Attachments.
- Activity History.

Chỉ hiển thị tab phù hợp với request type, trạng thái nghiệp vụ và phạm vi truy cập hiện tại.

Không phụ thuộc vào Permission Management chưa tồn tại.

### 13.5. Template Builder UX

Template Builder cần có:

- Sticky Toolbar.
- Field Library.
- Form Canvas.
- Field Settings.
- Drag-and-drop.
- Section Navigation.
- Undo/Redo khi phù hợp.
- Duplicate Field.
- Delete Field.
- Preview.
- Save Draft.
- Publish.
- Unsaved Changes Warning.

Không sử dụng popup cho mọi thao tác chỉnh sửa field.

Ưu tiên contextual configuration tại Right Panel.

Hỗ trợ thu gọn Left Panel và Right Panel để mở rộng Form Canvas.

Khi chọn field, hiển thị rõ field đang được chỉnh sửa.

Khi reorder field, giữ nguyên dữ liệu và conditional logic tương ứng.

### 13.6. Response Form UX

Response Form cần:

- Hiển thị rõ mục đích yêu cầu.
- Hiển thị deadline.
- Hiển thị required fields.
- Hiển thị progress.
- Chia section hợp lý.
- Hiển thị validation ngay tại field.
- Hiển thị file upload progress.
- Giữ dữ liệu người dùng đã nhập khi API lỗi.
- Điều hướng đến field chưa hợp lệ khi Submit.
- Có Save Draft và Submit rõ ràng.
- Có cảnh báo khi rời màn hình mà chưa lưu.
- Hiển thị nội dung cần bổ sung khi Revision Required.
- Highlight các field được yêu cầu chỉnh sửa.

### 13.7. Performance & Interaction

Tối ưu trải nghiệm thao tác, đặc biệt đối với Drawer, Modal, chuyển Tab và chuyển Route.

Yêu cầu:

- Drawer và Modal phải mở ngay, không chờ API hoàn thành.
- Hiển thị skeleton trong vùng dữ liệu đang loading.
- Không làm trắng toàn bộ màn hình khi refetch.
- Không gây layout shift.
- Hạn chế unnecessary re-render.
- Lazy-load các module nặng.
- Tận dụng RTK Query caching.
- Sử dụng tag invalidation đúng phạm vi.
- Không refetch toàn bộ màn hình sau mỗi mutation nếu không cần thiết.
- Không gọi trùng API khi chuyển tab.
- Không sử dụng Redux cho mọi local UI state.
- Tối ưu render Dynamic Form có nhiều field.
- Sử dụng virtualization khi danh sách hoặc dữ liệu lớn.
- Tránh xử lý dữ liệu nặng trên main thread.
- Hủy hoặc bỏ qua response cũ khi người dùng thay đổi filter hoặc context.
- Reset cache phù hợp khi đổi session hoặc tenant.

Đảm bảo trải nghiệm mượt mà ngay cả khi API có response time khoảng 300ms hoặc cao hơn.

## 14. Security, Authentication & Data Access

Dự án PMS hiện tại chưa triển khai hệ thống RBAC hoặc Permission Management hoàn chỉnh.

Không yêu cầu xây dựng mới Role Management, Permission Management hoặc Access Control Matrix trong phạm vi module này.

Tuy nhiên, việc chưa có RBAC không đồng nghĩa với việc cho phép truy cập dữ liệu không giới hạn.

Phải đảm bảo Authentication, Tenant Isolation và Business-Level Data Access.

### 14.1. Authentication

- Tái sử dụng cơ chế Authentication và Session hiện tại.
- Xác định User ID và Tenant ID từ authenticated context.
- Không tin tưởng User ID hoặc Tenant ID được truyền trực tiếp từ Frontend.
- Tích hợp với Buyer Portal và Supplier Portal hiện tại.
- Không xây dựng hệ thống Authentication mới.
- Không thay đổi AuthProvider hiện tại nếu không cần thiết.
- Không tạo thêm login flow riêng cho module.

### 14.2. Tenant Isolation

- Đảm bảo mọi dữ liệu nghiệp vụ thuộc đúng tenant.
- Không cho phép truy cập dữ liệu chéo tenant.
- Áp dụng tenant scope cho Template, Request, Assignment, Response, Attachment và Analytics.
- Background Jobs phải xử lý đúng tenant context.
- Kiểm tra tenant ownership đối với các entity được tham chiếu.
- Không sử dụng Tenant ID từ request body để thay thế authenticated tenant context.
- Đảm bảo cache và file storage không làm rò rỉ dữ liệu giữa các tenant.

### 14.3. Business-Level Data Access

Trong giai đoạn hiện tại, sử dụng các quy tắc truy cập dữ liệu dựa trên nghiệp vụ thay vì RBAC.

Request Owner:

- Quản lý request do mình khởi tạo.
- Theo dõi assignment và response thuộc request.
- Publish, Cancel hoặc Close request theo business rules.
- Chỉ định reviewer.
- Tổng hợp và export kết quả thuộc request của mình.

Template Owner:

- Quản lý template do mình sở hữu.
- Chỉnh sửa Draft.
- Publish hoặc Archive theo lifecycle.
- Các User khác chỉ được sử dụng Published Template trong phạm vi tenant và cơ chế truy cập đã được xác định.
- Không cho phép Supplier truy cập màn hình quản trị template.

Respondent:

- Chỉ được truy cập assignment được gửi cho mình hoặc đối tượng mà mình được hệ thống xác định là đại diện hợp lệ.
- Chỉ được chỉnh sửa response thuộc phạm vi assignment.
- Không được chỉnh sửa response của người khác.
- Không được truy cập response của Supplier khác.

Assigned Reviewer:

- Chỉ được review response thuộc request được phân công.
- Có thể Accept, Reject hoặc Request Revision theo business rules.
- Không được thay đổi câu trả lời gốc của respondent.

Supplier:

- Chỉ được truy cập dữ liệu liên quan đến Supplier của mình.
- Không được xem thông tin nội bộ của Buyer.
- Không được xem response hoặc chứng từ của Supplier khác.
- Không được truy cập Buyer Management APIs.

Các quy tắc trên là business-level access control, không phải hệ thống Role hoặc Permission Management.

Nếu dự án chưa có cơ chế xác định người đại diện Department hoặc Team, không tự suy diễn quyền truy cập từ membership.

Sử dụng assignment cụ thể hoặc yêu cầu người tạo request chỉ định respondent.

### 14.4. Future RBAC Integration

Thiết kế module theo hướng sẵn sàng tích hợp RBAC trong tương lai.

- Tách business-level access validation khỏi business processing.
- Tập trung logic kiểm tra quyền truy cập tại Backend.
- Không hardcode Role ID hoặc Permission ID.
- Không tạo bảng roles, permissions hoặc role_permissions mới.
- Không tạo Role Management UI.
- Không tạo Permission Management UI.
- Không tạo custom RBAC framework riêng cho module.
- Không phân tán logic kiểm tra quyền truy cập tại nhiều component Frontend.
- Không tự ý gán Admin Role cho người dùng.
- Khi PMS triển khai RBAC chính thức, có thể tích hợp mà không cần thay đổi toàn bộ nghiệp vụ.

Frontend chỉ hiển thị action phù hợp với trạng thái nghiệp vụ và khả năng truy cập do Backend xác định.

Không sử dụng việc ẩn button làm cơ chế bảo mật.

### 14.5. Activity History & Traceability

Lưu đầy đủ thông tin:

- Created By.
- Created At.
- Updated By.
- Updated At.
- Published By.
- Published At.
- Submitted By.
- Submitted At.
- Reviewed By.
- Reviewed At.
- Closed By.
- Closed At.

Lưu activity history cho các action quan trọng:

- Create.
- Update.
- Publish.
- Assign.
- Submit.
- Request Revision.
- Accept.
- Reject.
- Cancel.
- Close.
- Export.
- Convert.

Tái sử dụng Audit Log infrastructure hiện tại nếu có.

Nếu chưa có, chỉ xây dựng Activity History trong phạm vi module Information & Survey.

Không tự ý triển khai Global Audit Framework cho toàn bộ PMS.

## 15. AI-Ready Architecture

Thiết kế architecture có khả năng tích hợp AI Agent trong tương lai.

### 15.1. AI Template Generator

Tạo template và bộ câu hỏi từ mô tả nghiệp vụ.

Ví dụ: người dùng nhập yêu cầu đánh giá năng lực sản xuất của Supplier, AI đề xuất section, field, validation và chứng từ cần cung cấp.

### 15.2. AI Document Extraction

Trích xuất thông tin từ PDF, Excel, Word và các chứng từ được upload.

### 15.3. AI Response Validation

Phát hiện thông tin thiếu, dữ liệu mâu thuẫn hoặc chứng từ chưa đầy đủ.

### 15.4. AI Supplier Comparison

Phân tích và so sánh năng lực giữa các Supplier dựa trên response thực tế.

### 15.5. AI Demand Consolidation

Hỗ trợ nhận diện nhu cầu tương tự và đề xuất tổng hợp nhu cầu giữa các Department.

### 15.6. AI Survey Summary

Tóm tắt kết quả khảo sát, các vấn đề nổi bật và đề xuất hành động tiếp theo.

Architecture Requirements:

- Tách AI integration thành service hoặc adapter riêng.
- Không hardcode AI provider.
- Hỗ trợ mở rộng nhiều model.
- Không gửi dữ liệu nhạy cảm đến AI provider khi chưa được phép.
- AI output phải được validate trước khi sử dụng.
- AI chỉ hỗ trợ phân tích và đề xuất.
- Không tự động phê duyệt response.
- Không tự động thay đổi Master Data.
- Không tự động tạo giao dịch tài chính.
- Không bắt buộc tích hợp AI provider trong phạm vi MVP.

## 16. Implementation Strategy

Trước khi triển khai:

1. Review toàn bộ source code Frontend và Backend.
2. Review database schema và migration history.
3. Xác định các shared services, components và infrastructure có thể tái sử dụng.
4. Phân tích impact đối với các module hiện tại.
5. Xác định dependencies, risks và business assumptions.
6. Xác định các nghiệp vụ có thể tái sử dụng thay vì xây dựng mới.
7. Triển khai theo từng phase, đảm bảo tính nhất quán giữa Frontend, Backend và Database.

### Phase 1: Foundation

- Database Schema.
- Entities.
- Migration.
- Domain Models.
- Authentication Integration.
- Tenant Isolation.
- Business Data Access.
- Dynamic Form Engine.
- Shared Types.
- Backend Module Structure.

### Phase 2: Template Management

- Template CRUD.
- Template Versioning.
- Template Builder.
- Field Configuration.
- Conditional Logic.
- Dynamic Form Renderer.
- Preview.
- Publish.

### Phase 3: Request & Response

- Information Request.
- Survey.
- Target Audience.
- Assignment.
- My Assignments.
- Response Form.
- Save Draft.
- Submit Response.

### Phase 4: Review & Supplier Portal

- Review Workflow.
- Field Comments.
- Revision.
- Scoring.
- File Management.
- Supplier Portal Integration.
- Response History.

### Phase 5: Analytics & Background Jobs

- Overview Dashboard.
- Response Analytics.
- Supplier Comparison.
- Demand Consolidation.
- Excel Export.
- Background Jobs.
- Notification.
- Reminder.

### Phase 6: Integration & Optimization

- Master Data Integration.
- Procurement Integration.
- Performance Optimization.
- UI/UX Refinement.
- Seed Data.
- API Documentation.
- Technical Documentation.

### Implementation Constraints

Sau mỗi phase, chạy type checking, lint, build và migration validation để đảm bảo không phát sinh lỗi kỹ thuật.

Không xây dựng Test Plan, Test Cases, Acceptance Criteria hoặc Automated Test Suite trong phạm vi triển khai này.

Không dành thời gian tạo testing framework mới.

Không xóa hoặc vô hiệu hóa các cơ chế kiểm thử hiện tại của dự án.

Không triển khai RBAC, Role Management hoặc Permission Management.

Không chỉ tạo mock UI hoặc dữ liệu hardcode.

Phải triển khai đầy đủ luồng:

Frontend → API → Backend → Database

Không refactor các module ngoài scope nếu không thực sự cần thiết.

Không thay đổi business rules hiện tại khi chưa được xác nhận.

Không thực hiện destructive database operations.

Không reset hoặc xóa dữ liệu hiện tại.

Không tạo infrastructure trùng lặp nếu dự án đã có.

Không tự ý thay đổi technology stack.

Chủ động xử lý các lỗi phát sinh trong quá trình triển khai.

Không dừng lại ở bước phân tích, đề xuất kiến trúc hoặc implementation plan.

Sau khi xác định được architecture phù hợp, tiếp tục triển khai các chức năng trong phạm vi được yêu cầu.

Chỉ yêu cầu xác nhận khi gặp business rule chưa rõ có ảnh hưởng đáng kể, thay đổi không thể đảo ngược hoặc rủi ro ảnh hưởng đến dữ liệu và nghiệp vụ hiện tại.

## 17. Final Deliverables

Sau khi hoàn thành, cung cấp:

- Architecture Overview.
- Business Workflow.
- ERD.
- Database Migration Summary.
- API Endpoint Documentation.
- Danh sách màn hình đã triển khai.
- Business Data Access Rules.
- Danh sách file đã tạo và chỉnh sửa.
- Seed Data Instructions.
- Performance Considerations.
- Known Limitations.
- Remaining Tasks.
- Hướng dẫn sử dụng module.

Seed data cần có dữ liệu minh họa đầy đủ:

- Information Request Template.
- Demand Survey Template.
- Supplier Assessment Template.
- General Survey Template.
- Template Versions.
- Template Sections.
- Dynamic Fields.
- Conditional Logic.
- Requests.
- Assignments.
- Responses.
- Attachments Metadata.
- Reviews.
- Demand Consolidation Data.

Seed data phải tương thích với multi-tenant architecture hiện tại.

Sử dụng tenant ID được chỉ định hoặc tenant dành cho dữ liệu mẫu.

Không tự ý seed dữ liệu vào tenant production.

Seed script phải có khả năng chạy lại an toàn, không tạo duplicate records ngoài ý muốn và không ảnh hưởng đến dữ liệu đang tồn tại.

## 18. Expected Outcome

Xây dựng một module Dynamic Information Request & Survey Management hoàn chỉnh, có khả năng sử dụng thực tế trong môi trường doanh nghiệp.

Module phải đảm bảo:

- Tạo biểu mẫu động không cần Developer.
- Tái sử dụng template cho nhiều nghiệp vụ.
- Quản lý phiên bản template.
- Thu thập thông tin và chứng từ.
- Gửi yêu cầu đến User, Team, Department hoặc Supplier.
- Khảo sát nhu cầu mua hàng trong tương lai.
- Tổng hợp và so sánh kết quả.
- Quản lý response và revision history.
- Tích hợp với Buyer Portal và Supplier Portal.
- Không ảnh hưởng đến Procurement và Finance hiện tại.
- Không phát sinh giao dịch ngân sách ngoài workflow chính thức.
- Không phụ thuộc vào hệ thống RBAC chưa tồn tại.
- Sẵn sàng tích hợp RBAC và AI Agent trong tương lai.
- Đảm bảo tenant isolation và business-level data access.
- Đảm bảo hiệu năng, maintainability và khả năng mở rộng.
- Đảm bảo UI/UX chuyên nghiệp, hiện đại và nhất quán với PMS.

Ưu tiên triển khai thực tế, đầy đủ nghiệp vụ, chất lượng kiến trúc và trải nghiệm người dùng thay vì chỉ tạo tài liệu hoặc implementation plan.
