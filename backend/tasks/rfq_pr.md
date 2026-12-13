# Implement PR Item-Level RFQ Information & Document Requirements

## 1. Objective

Mở rộng module Dynamic Information Request & Survey Management để hỗ trợ Buyer cấu hình yêu cầu cung cấp thông tin, câu hỏi và chứng từ theo từng Item có trong Purchase Requisition (PR).

Khi khởi tạo RFQ từ PR, hệ thống phải kế thừa các yêu cầu tương ứng của từng PR Item.

Khi Supplier thực hiện báo giá, Supplier phải khai báo thông tin và upload chứng từ theo yêu cầu của Buyer.

Buyer có thể cấu hình yêu cầu bắt buộc hoặc không bắt buộc.

Tái sử dụng Dynamic Template Engine, Dynamic Form Renderer, File Management và các shared services đã được triển khai.

Không xây dựng thêm một Dynamic Form Engine riêng cho RFQ.

## 2. Template Type Extension

Bổ sung enum:

`RFQ_PR_ITEM_REQUIREMENT = 'rfq_pr_item_requirement'`

Tên hiển thị:

**RFQ Item Requirements (PR-based)**

Business Rules:

- Template type này chỉ dành cho yêu cầu thông tin và chứng từ theo từng PR Item khi khởi tạo RFQ từ PR.
- Không sử dụng template type này để tạo General Survey, Demand Survey hoặc Information Request độc lập.
- Không sử dụng cho RFQ không có nguồn từ PR.
- Chỉ Published Template mới được lựa chọn.
- Hỗ trợ Template Versioning.
- Không cho phép thay đổi template type sau khi template đã được sử dụng.
- Template đã Archive không được sử dụng cho cấu hình mới.
- Các PR và RFQ đã tham chiếu template version hợp lệ vẫn phải giữ nguyên dữ liệu lịch sử.

Template Builder phải hỗ trợ đầy đủ các field types đã có, đặc biệt:

- Short Text.
- Long Text.
- Number.
- Single Choice.
- Multiple Choice.
- Yes/No.
- File Upload.
- Image Upload.
- Date.
- Dynamic Table.
- Repeatable Section.
- Conditional Logic.

Không giới hạn template chỉ dành cho File Upload.

## 3. PR Item-Level Requirement Configuration

Bổ sung chức năng cấu hình RFQ Requirements theo từng dòng Item trong Purchase Requisition.

Requirement phải liên kết với PR Line ID, không chỉ liên kết với Item Master ID.

Một Item Master có thể xuất hiện trên nhiều PR Line với các yêu cầu khác nhau.

Ví dụ:

- PR Line 1: Item A yêu cầu hồ sơ năng lực sản xuất.
- PR Line 2: Item B yêu cầu chứng nhận chất lượng.
- PR Line 3: Item C không có yêu cầu bổ sung.
- PR Line 4: Item A yêu cầu tài liệu kỹ thuật khác với PR Line 1.

Mỗi PR Line có thể liên kết một hoặc nhiều Published Template thuộc loại RFQ_PR_ITEM_REQUIREMENT.

Thông tin cấu hình:

- PR ID.
- PR Line ID.
- Item ID.
- Template ID.
- Template Version ID.
- Requirement Level.
- Buyer Instructions.
- Display Order.
- Created By.
- Created At.
- Updated By.
- Updated At.

Requirement Level Enum:

- REQUIRED = 'required'
- OPTIONAL = 'optional'

Không bắt buộc tất cả PR Item phải có requirement.

Hỗ trợ:

- Add Requirement.
- Edit Requirement.
- Remove Requirement.
- Preview Template.
- Apply Template to Multiple Items.
- Copy Requirements from Another PR Line.
- Configure Required/Optional.
- Buyer Instructions.

Không cho phép cấu hình trùng cùng một template version trên cùng PR Line nếu không có mục đích nghiệp vụ rõ ràng.

Các thay đổi phải tuân thủ lifecycle và editability rules hiện tại của PR.

Không cho phép chỉnh sửa trực tiếp PR đã được khóa hoặc phê duyệt nếu workflow hiện tại không cho phép.

## 4. Required and Optional Business Rules

Phân biệt hai cấp độ requirement.

### 4.1. Template-Level Requirement

REQUIRED:

- Supplier bắt buộc hoàn thành biểu mẫu khi tham gia báo giá Item tương ứng.
- Tất cả required fields đang có hiệu lực phải được hoàn thành.
- Không cho phép Submit Quotation nếu requirement chưa hợp lệ.

OPTIONAL:

- Supplier có thể không cung cấp response cho template.
- Không block Submit Quotation nếu Supplier không sử dụng template optional.
- Nếu Supplier lựa chọn khai báo template optional, dữ liệu được cung cấp phải tuân thủ validation.
- Cho phép Supplier bỏ toàn bộ response optional nếu chưa muốn cung cấp.

### 4.2. Field-Level Requirement

Mỗi field trong template có cấu hình Required hoặc Optional.

Required field:

- Bắt buộc nhập câu trả lời hoặc upload file hợp lệ khi template được yêu cầu hoàn thành.
- Áp dụng conditional required nếu có.

Optional field:

- Có thể bỏ trống.
- Nếu có dữ liệu thì vẫn phải validate theo field configuration.

Ví dụ:

Template Production Capability:

- Monthly Production Capacity: Required.
- Production Capability Document: Required.
- ISO Certificate: Required.
- Product Catalogue: Optional.
- Additional Remarks: Optional.

Buyer có thể cấu hình requirement level riêng cho từng PR Line.

Cho phép Buyer override Required/Optional của từng field trong phạm vi PR Line Requirement nếu nghiệp vụ cần.

Field override phải được lưu riêng, không thay đổi template gốc hoặc Published Template Version.

Không cho phép override làm sai cấu trúc hoặc kiểu dữ liệu của template.

## 5. Create RFQ from PR

Khi khởi tạo RFQ từ một hoặc nhiều PR, hệ thống phải tự động kế thừa RFQ Requirements từ các PR Line được lựa chọn.

Phải giữ đầy đủ source reference:

- Source PR ID.
- Source PR Line ID.
- RFQ ID.
- RFQ Line ID.
- Template ID.
- Template Version ID.
- Requirement Level.
- Field Requirement Overrides.
- Buyer Instructions.

Tạo requirement snapshot cho RFQ Line.

Snapshot phải bao gồm:

- Template schema.
- Template version.
- Sections.
- Fields.
- Field types.
- Validation rules.
- Conditional logic.
- Required/Optional configuration.
- Buyer instructions.

Sau khi RFQ được phát hành:

- Không tự động cập nhật requirement khi template gốc thay đổi.
- Không tự động cập nhật requirement khi PR thay đổi.
- Không tự động chuyển sang template version mới.
- Không cho phép chỉnh sửa requirement trực tiếp nếu RFQ đã được gửi cho Supplier.

Nếu PMS đã có RFQ Amendment hoặc Revision Workflow, các thay đổi sau khi phát hành phải đi qua workflow đó.

Nếu chưa có Amendment Workflow, không tự ý xây dựng workflow mới ngoài phạm vi task.

### 5.1. Multiple PR Consolidation

Nếu RFQ được tạo từ nhiều PR:

- Phải kế thừa requirement của tất cả PR Line liên quan.
- Không được làm mất requirement khi nhiều PR Line có cùng Item ID.
- Không tự động ghi đè requirement của PR Line này bằng PR Line khác.
- Nếu RFQ Line được consolidate từ nhiều PR Line, phải giữ mapping đầy đủ giữa RFQ Line và các source PR Line.

Nếu cùng template version xuất hiện nhiều lần:

- Chỉ deduplicate khi requirement configuration tương đương.
- Giữ đầy đủ source references.
- Nếu cùng field có Required và Optional, áp dụng Required cho requirement đã hợp nhất.
- Nếu validation, conditional logic hoặc buyer instructions mâu thuẫn, yêu cầu Buyer review trước khi phát hành RFQ.
- Không tự động hợp nhất các template version khác nhau nếu có thể làm sai nghiệp vụ.

### 5.2. RFQ Draft Review

Trước khi Publish RFQ, Buyer phải có khả năng:

- Xem requirement được kế thừa theo từng Item.
- Preview biểu mẫu Supplier sẽ nhìn thấy.
- Kiểm tra Required/Optional.
- Xem nguồn requirement từ PR.
- Xem các requirement conflict.
- Điều chỉnh requirement trong phạm vi được workflow RFQ hiện tại cho phép.

Không làm thay đổi dữ liệu PR gốc khi Buyer chỉnh sửa cấu hình tại RFQ Draft.

## 6. Supplier Quotation Integration

Tích hợp requirement vào màn hình Supplier Quotation hiện tại.

Mỗi Quotation Line phải tham chiếu đúng RFQ Line và các requirement snapshot tương ứng.

Không tạo Information Request độc lập hoặc yêu cầu Supplier chuyển sang một module khác để hoàn thành biểu mẫu.

Supplier phải thực hiện khai báo ngay trong quy trình báo giá.

Hỗ trợ:

- View Buyer Requirements.
- Preview Required Documents.
- Answer Dynamic Questions.
- Upload Supporting Documents.
- Save Requirement Draft.
- Update Draft Response.
- Preview Response.
- View Completion Progress.

Mỗi Supplier có response độc lập.

Không chia sẻ câu trả lời, chứng từ hoặc dữ liệu báo giá giữa các Supplier.

Nếu một Supplier tham gia nhiều RFQ, response phải được lưu theo đúng RFQ và Quotation Line.

Không tự động tái sử dụng response cũ nếu chưa có action xác nhận phù hợp.

## 7. Quotation Submission Validation

Tích hợp requirement validation vào Quotation Submit Service hiện tại.

Không chỉ validate tại Frontend.

Trước khi Submit Quotation, Backend phải kiểm tra:

- Quotation status hợp lệ.
- Supplier thuộc đúng RFQ.
- RFQ còn cho phép báo giá.
- Quotation Line tham chiếu đúng RFQ Line.
- Required Template đã được hoàn thành.
- Required Fields đã có dữ liệu hợp lệ.
- Conditional Required Fields đã được hoàn thành.
- Required Attachments đã upload thành công.
- File đúng MIME type, extension và dung lượng.
- File thuộc đúng tenant và Supplier.
- File không ở trạng thái Processing hoặc Failed.
- Response tham chiếu đúng template snapshot.
- Không có dữ liệu không hợp lệ.

Nếu validation thất bại:

- Không cho phép Submit Quotation.
- Không thay đổi Quotation Status thành Submitted.
- Trả về structured validation errors.
- Xác định chính xác Quotation Line, Item, Template, Section và Field bị thiếu hoặc không hợp lệ.

Ví dụ:

Error Code: RFQ_ITEM_REQUIREMENT_INCOMPLETE

Error Details:

- Quotation Line ID.
- RFQ Line ID.
- Item Code.
- Item Name.
- Template Name.
- Field Key.
- Field Label.
- Error Type.
- Error Message.

Frontend phải hiển thị lỗi tại đúng Item và cho phép mở trực tiếp requirement đang thiếu.

Không sử dụng generic error message như "Invalid quotation" khi có thể xác định lỗi cụ thể.

Save Draft vẫn được phép khi chưa hoàn thành required fields.

Việc Submit Quotation và xác nhận requirement responses phải đảm bảo tính nhất quán trong transaction phù hợp.

## 8. Partial Quotation

Nếu PMS hiện tại hỗ trợ Partial Quotation hoặc No Bid:

- Chỉ validate requirement của Item mà Supplier thực sự tham gia báo giá.
- Item được đánh dấu No Bid không bắt buộc hoàn thành requirement.
- Không block toàn bộ Quotation do requirement của Item không tham gia báo giá.
- Khi Supplier chuyển Item từ No Bid sang Participating, phải validate lại requirement tương ứng.

Không tự ý thay đổi Partial Quotation business rules hiện tại.

Nếu PMS chưa hỗ trợ Partial Quotation, áp dụng validation cho toàn bộ Quotation Line theo workflow hiện tại.

## 9. Quotation Revision and Negotiation

Sau khi Quotation được Submit:

- Requirement response phải được khóa cùng Quotation Version tương ứng.
- Không cho phép Supplier chỉnh sửa trực tiếp chứng từ hoặc câu trả lời đã Submit.
- Lưu snapshot của response tại thời điểm Submit.

Nếu PMS hỗ trợ Quotation Revision hoặc Negotiation Round:

- Cho phép kế thừa requirement responses từ version trước.
- Giữ nguyên chứng từ đã cung cấp nếu vẫn hợp lệ.
- Cho phép cập nhật response theo lifecycle hiện tại.
- Lưu lịch sử thay đổi.
- Không ghi đè response của version trước.
- Validate lại các requirement bắt buộc trước khi Submit version mới.

Nếu Buyer yêu cầu bổ sung chứng từ, sử dụng workflow Revision hoặc Clarification hiện tại nếu có.

Không tự ý tạo thêm workflow đàm phán hoặc phê duyệt độc lập.

## 10. Buyer Quotation Review

Bổ sung khả năng xem requirement responses trong màn hình Buyer Quotation Detail và Supplier Comparison.

Buyer có thể:

- Xem thông tin theo từng Item.
- Xem danh sách câu hỏi và câu trả lời.
- Xem required documents.
- Preview và download file.
- Xem Buyer Instructions.
- Xem Template Version.
- Xem Source PR.
- Xem Response History.
- Xem Completion Status.
- So sánh thông tin giữa các Supplier.

Phân biệt rõ:

- Requirement Completion Status.
- Document Review Status.
- Quotation Status.

Supplier hoàn thành việc upload chứng từ không đồng nghĩa với việc Buyer đã xác nhận chứng từ hợp lệ về mặt nghiệp vụ.

Nếu có review chứng từ, hỗ trợ các trạng thái:

- Not Reviewed.
- Accepted.
- Rejected.
- Clarification Required.

Không tự động loại Supplier hoặc thay đổi Quotation Award chỉ vì document review status, trừ khi business rules hiện tại có quy định rõ.

## 11. Supplier Comparison

Mở rộng Supplier Comparison hiện tại để Buyer có thể đánh giá đồng thời:

- Item Price.
- Transportation Cost.
- Negotiated Price.
- Delivery Lead Time.
- Payment Terms.
- Requirement Completion.
- Supporting Documents.
- Technical Information.
- Production Capability.
- Quality Certification.

Bổ sung tab hoặc section Buyer Requirements.

Hỗ trợ Comparison Matrix:

- Mỗi Supplier là một cột.
- Mỗi Item là một nhóm.
- Mỗi requirement field là một dòng.
- Hiển thị câu trả lời tương ứng.
- Hiển thị file đính kèm.
- Highlight thông tin còn thiếu.
- Hiển thị Required/Optional.
- Hiển thị Document Review Status.

Không đưa toàn bộ dynamic fields vào bảng so sánh giá chính.

Tách riêng Commercial Comparison và Technical/Document Requirements để tránh bảng quá lớn và khó sử dụng.

Cho phép filter theo Item, Supplier, Template và Requirement Status.

## 12. Database Design

Review database schema và các entity hiện tại trước khi triển khai.

Đề xuất bổ sung các entities:

### purchase_requisition_line_requirements

Lưu cấu hình requirement theo PR Line.

Các thông tin chính:

- id
- tenant_id
- purchase_requisition_line_id
- template_id
- template_version_id
- requirement_level
- field_overrides
- buyer_instructions
- display_order
- created_by
- created_at
- updated_by
- updated_at

### rfq_line_requirements

Lưu requirement snapshot tại RFQ Line.

Các thông tin chính:

- id
- tenant_id
- rfq_line_id
- template_id
- template_version_id
- requirement_level
- schema_snapshot
- field_overrides
- buyer_instructions
- created_at

### rfq_line_requirement_sources

Lưu source mapping khi RFQ Line được tạo từ nhiều PR Line.

Các thông tin chính:

- id
- tenant_id
- rfq_line_requirement_id
- pr_line_requirement_id
- source_pr_line_id

### quotation_line_requirement_responses

Lưu response của Supplier theo Quotation Line.

Các thông tin chính:

- id
- tenant_id
- quotation_line_id
- rfq_line_requirement_id
- response_id
- response_version_id
- completion_status
- submitted_at
- created_at
- updated_at

Đây là database design tham khảo.

Ưu tiên tái sử dụng:

- information_templates
- information_template_versions
- information_responses
- information_response_versions
- information_response_answers
- information_response_attachments
- information_response_reviews

Không tạo hệ thống lưu câu trả lời và attachment riêng nếu Dynamic Form Engine đã hỗ trợ.

Không duplicate toàn bộ response data giữa Information & Survey và Quotation.

Chỉ tạo các integration entities cần thiết để liên kết PR, RFQ, Quotation và Dynamic Template Engine.

Đảm bảo foreign keys, unique constraints, indexes, tenant isolation và transaction consistency.

Không chỉnh sửa migration đã được apply.

Không thực hiện destructive migration.

## 13. Frontend UI/UX

Tái sử dụng React, TypeScript, Ant Design, RTK Query và Design System hiện tại.

### 13.1. PR Create/Edit/Detail

Bổ sung cột RFQ Requirements vào bảng Item.

Hiển thị:

- Not Configured.
- Required.
- Optional.
- Mixed Requirements.
- Number of Templates.

Hỗ trợ action:

- Configure Requirements.
- View Requirements.
- Apply to Selected Items.
- Remove Requirements.

Khi click Configure Requirements, mở Drawer.

Drawer bao gồm:

- Item Information.
- Template Selector.
- Selected Template Version.
- Requirement Level.
- Field-Level Required/Optional Configuration.
- Buyer Instructions.
- Template Preview.
- Apply.
- Cancel.

Template Selector chỉ hiển thị Published Template thuộc type RFQ_PR_ITEM_REQUIREMENT.

Không hiển thị các template khảo sát thông thường.

Hỗ trợ bulk configuration cho nhiều PR Line.

### 13.2. RFQ Create from PR

Bổ sung requirement summary theo từng RFQ Line.

Hiển thị:

- Inherited Requirements.
- Source PR.
- Source PR Line.
- Template Name.
- Template Version.
- Required/Optional.
- Requirement Conflicts.

Buyer có thể preview toàn bộ requirement trước khi Publish RFQ.

Không hiển thị tất cả dynamic fields trực tiếp trong bảng Item.

### 13.3. Supplier Quotation

Bổ sung cột Buyer Requirements.

Hiển thị:

- No Requirement.
- Optional.
- Not Started.
- In Progress.
- Completed.
- Invalid.

Hiển thị completion progress.

Ví dụ: 3/5 Required Fields Completed.

Khi click vào requirement, mở Drawer để Supplier khai báo.

Drawer bao gồm:

- Item Information.
- Buyer Instructions.
- Template Name.
- Completion Progress.
- Dynamic Form.
- Required Fields.
- File Upload.
- Save Draft.
- Close.

Sử dụng Dynamic Form Renderer hiện tại.

Không tạo form riêng cho từng Item.

Hỗ trợ chuyển giữa các Item trong Drawer khi Quotation có nhiều Item.

Không bắt buộc đóng Drawer rồi mở lại để khai báo Item tiếp theo.

### 13.4. Quotation Submit UX

Khi còn requirement bắt buộc chưa hoàn thành:

- Hiển thị tổng số Item chưa hoàn thành.
- Highlight các Quotation Line liên quan.
- Hiển thị số lượng required fields còn thiếu.
- Cho phép click để mở đúng requirement.
- Disable Submit khi Frontend xác định dữ liệu chưa hợp lệ.
- Backend vẫn phải validate độc lập.

Khi Backend trả về validation errors, giữ nguyên toàn bộ dữ liệu báo giá người dùng đã nhập.

Không reset Quotation Form.

### 13.5. Buyer Review UX

Bổ sung tab Requirements trong Quotation Detail khi có dữ liệu.

Hỗ trợ:

- Item Selector.
- Supplier Selector khi phù hợp.
- Requirement Summary.
- Dynamic Response Viewer.
- Attachment Preview.
- Download File.
- Review Status.
- Response History.

Đảm bảo giao diện chuyên nghiệp, compact và nhất quán với PMS.

Table phải có sticky header, pagination cố định và scroll trong phạm vi workspace.

Drawer phải mở ngay, không chờ toàn bộ API hoàn thành.

Sử dụng skeleton loading và lazy loading phù hợp.

Không refetch toàn bộ Quotation khi chỉ cập nhật requirement của một Item.

## 14. Security & Data Access

PMS hiện tại chưa có RBAC hoặc Permission Management.

Không xây dựng hệ thống phân quyền mới trong phạm vi task này.

Tái sử dụng Authentication, Tenant Context và Buyer/Supplier Portal hiện tại.

Đảm bảo:

- Buyer chỉ truy cập PR, RFQ và Quotation theo phạm vi nghiệp vụ hiện tại.
- Supplier chỉ truy cập RFQ được gửi cho mình.
- Supplier chỉ truy cập requirement response thuộc Quotation của mình.
- Không truy cập chéo tenant.
- Không truy cập response hoặc attachment của Supplier khác.
- Không expose internal buyer comments.
- Không tin tưởng Supplier ID hoặc Tenant ID truyền trực tiếp từ Frontend.
- Kiểm tra ownership của mọi attachment.
- Không cho phép download file chỉ dựa vào File ID.

Tách business data access validation khỏi business processing để sẵn sàng tích hợp RBAC trong tương lai.

## 15. Existing Business Constraints

Requirement chỉ là thông tin và chứng từ bổ sung phục vụ quá trình RFQ và Supplier Quotation.

Không được:

- Thay đổi PR Approval Workflow hiện tại.
- Thay đổi RFQ Lifecycle ngoài phạm vi cần thiết.
- Thay đổi Quotation Pricing Logic.
- Thay đổi Negotiation Pricing Logic.
- Thay đổi Budget Reservation.
- Thay đổi Budget Commitment.
- Thay đổi Budget Consumption.
- Tạo Budget Ledger Entry từ requirement response.
- Tự động tạo Purchase Order.
- Tự động cập nhật Item Master.
- Tự động cập nhật Supplier Master.
- Tự động loại Supplier khỏi RFQ.
- Tự động Award Supplier.

PR không có requirement phải tiếp tục hoạt động bình thường.

RFQ không có requirement phải tiếp tục hoạt động bình thường.

Supplier Quotation không có requirement phải tiếp tục Submit theo workflow hiện tại.

Đảm bảo backward compatibility đối với toàn bộ dữ liệu PR, RFQ và Quotation đã tồn tại.

## 16. Implementation Strategy

Review source code hiện tại của:

- Purchase Requisition.
- PR Line.
- RFQ.
- RFQ Line.
- RFQ Creation from PR.
- Supplier Quotation.
- Quotation Line.
- Quotation Submit Service.
- Quotation Revision.
- Negotiation.
- Supplier Comparison.
- Dynamic Template Engine.
- File Management.
- Authentication.
- Tenant Context.

Sau đó triển khai theo thứ tự:

Phase 1:

- Template Type Enum.
- Database Integration Entities.
- Migration.
- PR Line Requirement Configuration.

Phase 2:

- PR UI/UX.
- Bulk Requirement Configuration.
- RFQ Requirement Inheritance.
- Requirement Snapshot.
- Multiple PR Consolidation.

Phase 3:

- Supplier Quotation Integration.
- Dynamic Form Rendering.
- Attachment Management.
- Draft Response.
- Quotation Submission Validation.

Phase 4:

- Buyer Requirement Review.
- Supplier Comparison.
- Quotation Revision Integration.
- Activity History.
- Performance Optimization.

Phase 5:

- Seed Data.
- Swagger Documentation.
- Technical Documentation.
- UI/UX Refinement.

Không xây dựng Test Plan, Test Cases, Acceptance Criteria hoặc Automated Test Suite.

Không tạo testing framework mới.

Chỉ thực hiện type checking, lint, build và migration validation để kiểm tra lỗi kỹ thuật.

Không dừng lại ở implementation plan.

Triển khai đầy đủ Frontend, Backend, API và Database.

Không refactor các module ngoài phạm vi nếu không thực sự cần thiết.

## 17. Final Deliverables

Sau khi hoàn thành, cung cấp:

- Business Workflow.
- Database ERD.
- Migration Summary.
- Template Type Enum.
- Requirement Level Enum.
- API Documentation.
- Danh sách màn hình đã triển khai.
- Danh sách file đã tạo và chỉnh sửa.
- Business Data Access Rules.
- Seed Data Instructions.
- Known Limitations.
- Remaining Tasks.

Seed data cần minh họa:

- PR có nhiều Item.
- Item có Required Template.
- Item có Optional Template.
- Item không có Requirement.
- Item có nhiều Template.
- Template có Required File Upload.
- Template có Optional File Upload.
- Template có câu hỏi và Conditional Logic.
- RFQ được tạo từ PR.
- Nhiều Supplier tham gia báo giá.
- Quotation Requirement Responses.
- Buyer Requirement Review.

Seed data phải chạy an toàn theo tenant được chỉ định và không ảnh hưởng production data.

Mục tiêu cuối cùng là đảm bảo Buyer có thể định nghĩa yêu cầu cung cấp thông tin và chứng từ ngay từ từng PR Item, tự động kế thừa sang RFQ và bắt buộc Supplier hoàn thành các yêu cầu cần thiết trước khi Submit Quotation, đồng thời không ảnh hưởng đến quy trình mua hàng và tài chính hiện tại.
