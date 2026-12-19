# Implement AI-Powered Demo Tenant Provisioning & Industry-Based Data Generation

## 1. Objective – Mục tiêu

Xây dựng tính năng tự động khởi tạo tài khoản và môi trường Demo cho khách hàng tiềm năng của hệ thống PMS (Procurement Management System).

Khi khách hàng có nhu cầu trải nghiệm sản phẩm, hệ thống cho phép lựa chọn ngành hàng, quy mô doanh nghiệp và tự động sử dụng AI Model để xây dựng bộ dữ liệu mô phỏng hoạt động mua sắm thực tế trong 3 năm liên tiếp.

Mỗi khách hàng phải có một môi trường Demo độc lập, đầy đủ dữ liệu để trải nghiệm toàn bộ tính năng hiện có của hệ thống mà không cần khai báo dữ liệu thủ công từ đầu.

## 2. General Requirements

- Review toàn bộ source code Frontend, Backend, Database Schema, Entity, Migration, API, Business Service và các module hiện có trước khi triển khai.
- Thống kê toàn bộ bảng dữ liệu và xác định quan hệ phụ thuộc giữa các bảng.
- Đảm bảo tất cả module nghiệp vụ hiện có đều được hỗ trợ khởi tạo dữ liệu Demo.
- Không ảnh hưởng đến dữ liệu Production và các tenant đang hoạt động.
- Tái sử dụng Business Service, Validation, Design System và kiến trúc hiện tại.
- Không hardcode danh sách mặt hàng, nhà cung cấp, đơn giá, ngân sách hoặc dữ liệu giao dịch theo từng ngành hàng.
- AI Model chịu trách nhiệm quyết định nội dung và kịch bản dữ liệu.
- Backend chịu trách nhiệm tính toán, kiểm tra, thực thi và đảm bảo tính nhất quán.
- Thiết kế theo hướng có thể mở rộng khi hệ thống phát triển thêm module hoặc ngành hàng mới.

## 3. Demo Tenant Configuration

Xây dựng một màn hình quản lý Demo Tenant dành cho quản trị viên hệ thống.

### 3.1. Customer Information

Cho phép khai báo:

- Customer Name.
- Company Name.
- Contact Name.
- Email.
- Phone Number.
- Country.
- Currency.
- Language.
- Timezone.

### 3.2. Industry Selection

Cho phép lựa chọn một hoặc nhiều ngành hàng phù hợp với nhu cầu mua sắm của khách hàng.

| Industry Code | Industry Name |
|---|---|
| FMCG | Fast-Moving Consumer Goods |
| INDUSTRIAL_SUPPLIES | Vật tư nhà máy |
| EQUIPMENT | Máy móc và thiết bị |
| OFFICE_SUPPLIES | Vật tư văn phòng |
| IT_EQUIPMENT | Thiết bị công nghệ |
| CONSTRUCTION | Vật liệu xây dựng |
| OTHER | Ngành hàng khác |

Khi chọn OTHER, cho phép nhập mô tả ngành hàng để AI phân tích và xây dựng dữ liệu tương ứng.

Danh sách ngành hàng phải có khả năng cấu hình và mở rộng, không giới hạn cố định trong source code.

### 3.3. Business Configuration

Cho phép khai báo:

- Company Size: Small / Medium / Large / Enterprise.
- Business Description.
- Number of Employees.
- Number of Departments.
- Number of Branches / Factories.
- Annual Procurement Budget (Optional).
- Data Volume: Light / Standard / Enterprise.
- Historical Data Period: mặc định 3 năm liên tiếp.
- Demo Expiration Date.
- AI Model Configuration.
- Additional Instructions for AI.

Nếu người dùng không khai báo các thông tin tùy chọn, AI tự động đề xuất giá trị phù hợp với ngành hàng và quy mô doanh nghiệp.

## 4. End-to-End Provisioning Workflow

Quy trình xử lý:

1. Admin tạo Demo Request.
2. Khách hàng hoặc Admin lựa chọn ngành hàng.
3. Khai báo thông tin doanh nghiệp và cấu hình Demo.
4. AI phân tích đặc điểm ngành hàng.
5. AI xây dựng Business Profile.
6. AI xây dựng Data Generation Blueprint.
7. Backend kiểm tra cấu trúc và tính khả thi của Blueprint.
8. Khởi tạo Tenant ID độc lập.
9. Khởi tạo Master Data.
10. Khởi tạo dữ liệu ngân sách trong 3 năm.
11. Khởi tạo Transaction Data theo đúng trình tự nghiệp vụ.
12. Khởi tạo dữ liệu báo cáo, thông báo, lịch sử hoạt động và các dữ liệu liên quan.
13. Thực hiện Data Integrity Validation.
14. Kiểm tra Data Coverage của toàn bộ module.
15. Kích hoạt tài khoản Demo.
16. Gửi thông tin truy cập cho khách hàng.

Chỉ kích hoạt môi trường Demo khi dữ liệu đã được khởi tạo và kiểm tra thành công.

## 5. AI Business Scenario Generation

AI không chỉ sinh dữ liệu ngẫu nhiên mà phải xây dựng một doanh nghiệp giả lập có bối cảnh hoạt động rõ ràng.

AI chịu trách nhiệm quyết định:

- Mô hình hoạt động của doanh nghiệp.
- Cơ cấu tổ chức.
- Phòng ban và trung tâm chi phí.
- Chi nhánh, nhà máy và địa điểm giao hàng.
- Danh mục mua sắm.
- Danh sách mặt hàng.
- Thông số kỹ thuật mặt hàng.
- Đơn vị tính.
- Nhà cung cấp.
- Mức giá tham khảo giả lập.
- Số lượng mua hàng.
- Ngân sách theo năm.
- Nhu cầu mua hàng theo tháng và quý.
- Tần suất mua hàng.
- Tỷ lệ tăng trưởng chi phí.
- Biến động giá.
- Điều khoản thanh toán.
- Điều khoản giao hàng.
- Tỷ lệ giao hàng đúng hạn.
- Kịch bản đàm phán và lựa chọn nhà cung cấp.
- Các trường hợp ngoại lệ trong nghiệp vụ.

AI phải tạo ra một Business Scenario thống nhất trước khi sinh dữ liệu chi tiết.

Không thực hiện các request AI độc lập cho từng bảng mà không có Business Context chung.

## 6. Industry-Based Data Generation

### 6.1. FMCG

Dữ liệu tập trung vào:

- Thực phẩm và đồ uống.
- Hàng tiêu dùng.
- Nguyên liệu sản xuất.
- Bao bì đóng gói.
- Vật tư phân phối.
- Hàng hóa có hạn sử dụng.

Đặc điểm giao dịch:

- Tần suất mua hàng cao.
- Số lượng giao dịch lớn.
- Nhiều đơn hàng định kỳ.
- Giá trị đơn vị tương đối thấp.
- Biến động nhu cầu theo mùa.
- Nhiều địa điểm giao hàng.

### 6.2. Industrial Supplies

Dữ liệu tập trung vào:

- Vòng bi.
- Dây curoa.
- Dầu nhớt công nghiệp.
- Vật tư bảo trì.
- Linh kiện điện.
- Thiết bị bảo hộ lao động.
- Vật tư cơ khí.
- Phụ tùng thay thế.

Đặc điểm giao dịch:

- Mua hàng theo nhu cầu bảo trì.
- Mua hàng khẩn cấp.
- Mua hàng định kỳ.
- Nhiều yêu cầu kỹ thuật.
- Phân bổ chi phí theo nhà máy và phòng ban.
- Nhà cung cấp chuyên ngành.

### 6.3. Equipment

Dữ liệu tập trung vào:

- Máy móc sản xuất.
- Máy nén khí.
- Xe nâng.
- Thiết bị kiểm tra chất lượng.
- Thiết bị tự động hóa.
- Thiết bị công nghiệp.
- Thiết bị công nghệ.

Đặc điểm giao dịch:

- Giá trị đơn hàng lớn.
- Tần suất mua hàng thấp hơn.
- Quy trình phê duyệt nhiều cấp nếu hệ thống hỗ trợ.
- RFQ yêu cầu hồ sơ kỹ thuật.
- So sánh nhiều nhà cung cấp.
- Điều khoản bảo hành.
- Thời gian giao hàng dài.
- Phân bổ ngân sách đầu tư.

Các ví dụ trên chỉ là định hướng nghiệp vụ. AI phải tự quyết định danh sách mặt hàng, số lượng, giá trị và kịch bản cụ thể, không sử dụng các ví dụ này như dữ liệu hardcode.

## 7. Historical Data Generation – 3 Years

Khởi tạo dữ liệu cho 3 năm tài chính liên tiếp, mặc định gồm năm hiện tại và 2 năm trước đó.

Ví dụ nếu khởi tạo Demo trong năm 2026:

- 2024: Historical Year 1.
- 2025: Historical Year 2.
- 2026: Current Year.

### Historical Year 1

- Dữ liệu hoạt động mua sắm đã phát sinh.
- Ngân sách và chi phí lịch sử.
- PR, RFQ, PO đã hoàn thành hoặc hủy.
- Lịch sử giao dịch với nhà cung cấp.

### Historical Year 2

- Tiếp tục sử dụng Master Data phù hợp từ năm trước.
- Thay đổi giá mua.
- Thay đổi ngân sách.
- Thêm nhà cung cấp và mặt hàng mới.
- Phát sinh các nhu cầu mua hàng mới.
- Có dữ liệu để so sánh với năm trước.

### Current Year

- Dữ liệu phát sinh từ đầu năm đến ngày khởi tạo Demo.
- PR đang chờ xử lý.
- RFQ đang diễn ra.
- Supplier đang báo giá.
- RFQ đang chờ lựa chọn nhà cung cấp.
- PO đang xử lý.
- Các giao dịch đã hoàn thành.
- Ngân sách đã sử dụng và ngân sách còn lại.
- Các kế hoạch mua hàng trong tương lai nếu module hiện tại hỗ trợ.

Không sinh giao dịch đã hoàn thành với ngày nghiệp vụ nằm trong tương lai.

Dữ liệu giữa các năm phải có tính kế thừa, phản ánh sự thay đổi và tăng trưởng hợp lý của cùng một doanh nghiệp.

## 8. Master Data Generation

Khởi tạo đầy đủ Master Data theo các Entity thực tế đang tồn tại trong hệ thống.

Bao gồm nhưng không giới hạn:

- Tenant.
- Company.
- Organization.
- User.
- Employee.
- Department.
- Cost Center.
- Branch.
- Factory.
- Delivery Location.
- Fiscal Year.
- Fiscal Period.
- Currency.
- Exchange Rate.
- Unit of Measure.
- Item Category.
- Item Group.
- Item Master.
- Supplier.
- Supplier Category.
- Supplier Contact.
- Supplier Address.
- Payment Terms.
- Delivery Terms.
- Tax Configuration.
- Approval Workflow.
- Requirement Template.
- Document Template.
- Numbering Configuration.
- System Configuration.

Không tạo dữ liệu trùng lặp hoặc sinh các Master Data không có ý nghĩa sử dụng.

Đối với các bảng cấu hình hệ thống dùng chung, cần tái sử dụng dữ liệu hiện có thay vì nhân bản không cần thiết.

## 9. Transaction Data Generation

Review và khởi tạo dữ liệu cho toàn bộ Transaction Entity hiện có.

### 9.1. Budget Management

- Annual Budget.
- Department Budget.
- Cost Center Budget.
- Budget Allocation.
- Budget Adjustment.
- Budget Transfer nếu được hỗ trợ.
- Budget Reservation.
- Budget Commitment.
- Budget Consumption.
- Budget Ledger.
- Budget Utilization.

Dữ liệu ngân sách phải khớp với giao dịch mua hàng và tuân thủ cơ chế Budget Ledger hiện tại.

Không bypass các cơ chế bảo vệ tính bất biến của Budget Ledger.

### 9.2. Purchase Requisition

Sinh dữ liệu PR với:

- Nhiều phòng ban yêu cầu mua hàng.
- Nhiều mặt hàng trên cùng một PR.
- Nhiều địa điểm giao hàng.
- Nhiều trung tâm chi phí.
- Ngân sách tương ứng.
- Ngày yêu cầu giao hàng.
- Mức độ ưu tiên.
- Hồ sơ đính kèm.
- Lịch sử phê duyệt.
- Lý do từ chối hoặc hủy.

Phân bổ dữ liệu theo các trạng thái thực tế đang được hệ thống hỗ trợ.

### 9.3. RFQ / Sourcing Management

Khởi tạo dữ liệu RFQ từ các PR hợp lệ.

Bao gồm:

- RFQ Information.
- RFQ Items.
- PR Item References.
- Supplier Invitations.
- Supplier Responses.
- Item Requirements.
- Requirement Templates.
- Technical Documents.
- Commercial Quotations.
- Item Price.
- Shipping Price.
- Delivery Locations.
- Payment Terms.
- Delivery Terms.
- Quotation Revisions.
- Supplier Comparison.
- Supplier Award.
- RFQ Closing History.

Phải có dữ liệu trải nghiệm đầy đủ luồng Stage-Gated Supplier Response:

- Stage 1: Item Requirements.
- Stage 2: Commercial Quotation.
- Stage 3: Review & Submit.

AI quyết định sự khác biệt về giá, năng lực cung ứng, thời gian giao hàng và điều khoản giữa các nhà cung cấp.

Không tạo toàn bộ báo giá có giá trị giống nhau.

### 9.4. Purchase Order

Khởi tạo PO từ các nguồn hiện có:

- Approved PR.
- Completed RFQ.

Đảm bảo:

- Tham chiếu đúng PR và RFQ.
- Tham chiếu đúng Item và Supplier.
- Đúng số lượng được lựa chọn.
- Đúng đơn giá đã được chấp nhận.
- Đúng địa điểm giao hàng.
- Đúng điều khoản thanh toán.
- Đúng điều khoản giao hàng.
- Đúng ngân sách.

Nếu RFQ lựa chọn nhiều nhà cung cấp cho các Item khác nhau, phải tạo các PO tương ứng với từng nhà cung cấp theo nghiệp vụ hiện tại.

### 9.5. Other Existing Modules

Tự động xác định và bổ sung dữ liệu cho các module còn lại đang được triển khai trong hệ thống.

Ví dụ:

- Goods Receipt.
- Invoice.
- Payment.
- Supplier Performance.
- Notifications.
- Audit Logs.
- Approval History.
- Reports.
- Attachments.
- Activity History.

Chỉ sinh dữ liệu cho các module thực sự tồn tại. Không tự ý phát triển module nghiệp vụ mới ngoài phạm vi task này.

## 10. Business Scenario Coverage

Dữ liệu Demo phải hỗ trợ khách hàng trải nghiệm nhiều tình huống thực tế, không chỉ Happy Path.

Bao gồm:

- Mua hàng trực tiếp từ PR.
- Mua hàng thông qua RFQ.
- RFQ có nhiều nhà cung cấp.
- RFQ có nhiều mặt hàng.
- RFQ có nhiều địa điểm giao hàng.
- RFQ có yêu cầu hồ sơ kỹ thuật.
- Supplier từ chối báo giá.
- Supplier chưa phản hồi.
- Supplier báo giá nhiều phiên bản.
- Lựa chọn nhiều nhà cung cấp trong cùng RFQ.
- PO có giá trị lớn.
- PR vượt ngân sách và bị chặn hoặc xử lý theo quy tắc hiện tại.
- PR bị từ chối.
- PR bị hủy.
- Điều chỉnh ngân sách.
- Mua hàng khẩn cấp.
- Biến động giá mua theo thời gian.
- Các giao dịch đang chờ người dùng tiếp tục xử lý.

Mỗi module cần có dữ liệu lịch sử và dữ liệu đang xử lý để khách hàng có thể trực tiếp thao tác.

## 11. AI Data Generation Architecture

Thiết kế AI Data Generation Engine theo các thành phần độc lập:

### AI Provider Adapter

- Hỗ trợ cấu hình nhiều AI Provider.
- Hỗ trợ lựa chọn AI Model.
- Quản lý timeout, retry và rate limit.
- Theo dõi token usage và chi phí.
- Không hardcode API Key.
- Cho phép thay đổi Model mà không cần thay đổi Business Logic.

### Business Context Generator

Sinh thông tin doanh nghiệp, ngành hàng, quy mô, cơ cấu tổ chức và đặc điểm mua sắm.

### Data Blueprint Generator

Sinh kế hoạch dữ liệu có cấu trúc JSON bao gồm:

- Business Profile.
- Industry Profile.
- Master Data Plan.
- Procurement Categories.
- Item Catalog.
- Supplier Catalog.
- Financial Profile.
- Annual Budget Plan.
- Transaction Volume.
- Transaction Scenarios.
- Price Distribution.
- Historical Growth.
- Workflow Distribution.

### Schema Validator

Kiểm tra dữ liệu AI trả về theo JSON Schema hoặc cơ chế schema validation hiện có.

### Data Generation Engine

Chuyển Blueprint thành dữ liệu thực tế thông qua Business Service của Backend.

### Business Integrity Validator

Kiểm tra toàn bộ dữ liệu đã sinh và các quan hệ nghiệp vụ trước khi kích hoạt Tenant.

AI không được quyền thực thi SQL trực tiếp, truy cập dữ liệu Production hoặc tự quyết định các thao tác thay đổi Database Schema.

## 12. Database Coverage & Dependency Management

Xây dựng Demo Data Generator Registry để quản lý các bảng và module cần sinh dữ liệu.

Mỗi Generator cần khai báo:

- Module Name.
- Entity Name.
- Dependencies.
- Generation Order.
- Generation Strategy.
- Required / Optional.
- Validation Rules.
- Supported Scenarios.
- Generated Record Count.

Tự động kiểm tra các Entity hiện có và đối chiếu với Generator Registry.

Phân loại bảng thành:

- Tenant-specific Master Data.
- Tenant-specific Transaction Data.
- Global Reference Data.
- Derived Data.
- Audit Data.
- Technical / Infrastructure Data.
- Security-sensitive Data.

Không yêu cầu sinh dữ liệu giả vào các bảng kỹ thuật, session, token, migration history hoặc bảng bảo mật không phù hợp.

Mục tiêu là 100% bảng được đánh giá và 100% module nghiệp vụ đủ điều kiện có dữ liệu Demo.

Khi có Entity hoặc module mới chưa được hỗ trợ, hệ thống phải đưa ra cảnh báo Data Coverage.

## 13. Data Integrity & Business Consistency

Đảm bảo:

- Tất cả dữ liệu thuộc đúng Tenant ID.
- Không có Foreign Key không hợp lệ.
- Không có Orphan Records.
- Không trùng mã chứng từ.
- Không có giao dịch tham chiếu đến Master Data không tồn tại.
- Ngày PR, RFQ, PO và các chứng từ liên quan đúng trình tự.
- Tổng giá trị Item khớp với giá trị chứng từ.
- Thuế, chiết khấu và chi phí vận chuyển được tính chính xác.
- Số lượng mua không vượt quá phạm vi nghiệp vụ cho phép.
- Giá PO khớp với kết quả lựa chọn Supplier.
- Ngân sách và Budget Ledger khớp với giao dịch.
- Fiscal Period phù hợp với ngày nghiệp vụ.
- Trạng thái chứng từ và lịch sử xử lý nhất quán.
- Dashboard và Reports phản ánh đúng dữ liệu thực tế.

AI có thể quyết định số liệu đầu vào nhưng Backend phải chịu trách nhiệm tính toán các giá trị dẫn xuất.

Không sử dụng AI để tự tính số dư ngân sách, tổng tiền chứng từ hoặc các giá trị tài chính cần độ chính xác tuyệt đối.

## 14. Background Job & Queue Processing

Do khối lượng dữ liệu lớn, quá trình khởi tạo Demo phải chạy thông qua Background Job.

Tái sử dụng Queue Infrastructure hiện có.

Yêu cầu:

- Không block HTTP Request.
- Batch Processing.
- Chunk Processing.
- Configurable Concurrency.
- Retry Mechanism.
- Checkpoint.
- Resume Failed Job.
- Idempotency.
- Cancel Job.
- Progress Tracking.
- Error Logging.
- Generation Summary.

Trạng thái đề xuất:

- DRAFT.
- PENDING.
- ANALYZING_INDUSTRY.
- GENERATING_BLUEPRINT.
- VALIDATING_BLUEPRINT.
- PROVISIONING_TENANT.
- GENERATING_MASTER_DATA.
- GENERATING_TRANSACTION_DATA.
- VALIDATING_DATA.
- READY.
- FAILED.
- CANCELLED.
- EXPIRED.

Khi một bước thất bại, cho phép retry từ checkpoint an toàn mà không sinh dữ liệu trùng lặp.

Không cho phép khách hàng đăng nhập vào tenant đang khởi tạo hoặc chưa vượt qua bước validation.

## 15. Demo Data Volume Configuration

Cho phép lựa chọn quy mô dữ liệu.

| Data Type | Light | Standard | Enterprise |
|---|---:|---:|---:|
| Departments | 5 | 10 | 20 |
| Suppliers | 20 | 80 | 200 |
| Items | 100 | 500 | 2,000 |
| Delivery Locations | 3 | 10 | 30 |
| PR / 3 Years | 150 | 1,000 | 5,000 |
| RFQ / 3 Years | 60 | 400 | 2,000 |
| PO / 3 Years | 100 | 800 | 4,000 |

Các số liệu trên là quy mô tham khảo, không phải số lượng bắt buộc.

AI đề xuất khối lượng dữ liệu phù hợp với Business Profile trong giới hạn tài nguyên được Backend cấu hình.

Không sinh RFQ hoặc PO vượt quá khả năng đáp ứng của các chứng từ nguồn.

## 16. Frontend – Demo Tenant Management

Bổ sung SubMenu:

**System Administration → Demo Tenant Management**

Màn hình quản lý gồm:

### Summary Cards

- Total Demo Tenants.
- Active Demo Tenants.
- Generating.
- Failed.
- Expiring Soon.
- Expired.

### Demo Tenant List

Sử dụng Enterprise Table hoặc shared Table Component hiện có.

Các cột:

- Company Name.
- Customer Name.
- Industry.
- Company Size.
- Data Volume.
- Historical Period.
- AI Model.
- Generation Progress.
- Data Coverage.
- Status.
- Created Date.
- Expiration Date.
- Last Login.
- Actions.

### Actions

- Create Demo.
- View Details.
- View AI Blueprint.
- View Generation Progress.
- View Data Summary.
- Retry Failed Job.
- Resend Invitation.
- Extend Expiration.
- Reset Demo Data.
- Suspend Demo.
- Delete Demo.

Các thao tác Reset và Delete phải có Confirmation Modal và kiểm tra quyền quản trị phù hợp.

## 17. Frontend – Create Demo Wizard

Thiết kế quy trình khởi tạo theo dạng Stepper.

### Step 1 – Customer Information

Khai báo thông tin khách hàng và doanh nghiệp.

### Step 2 – Industry & Business Profile

Lựa chọn ngành hàng, quy mô và mô tả nhu cầu mua sắm.

### Step 3 – Data Configuration

Cấu hình thời gian, khối lượng dữ liệu, AI Model và thời hạn Demo.

### Step 4 – AI Blueprint Preview

Hiển thị kết quả phân tích của AI:

- Business Overview.
- Procurement Categories.
- Estimated Item Count.
- Estimated Supplier Count.
- Annual Budget.
- Estimated Transaction Count.
- Business Scenarios.
- Module Coverage.
- Estimated Generation Cost nếu có thể tính được.

Cho phép Admin chỉnh sửa cấu hình hoặc yêu cầu AI Regenerate Blueprint.

### Step 5 – Review & Generate

Hiển thị toàn bộ thông tin trước khi khởi tạo.

Sau khi Confirm, chuyển sang màn hình theo dõi tiến độ.

Sử dụng React, TypeScript, Ant Design và RTK Query theo kiến trúc Frontend hiện tại.

## 18. Generation Monitoring

Xây dựng màn hình theo dõi quá trình khởi tạo dữ liệu.

Hiển thị:

- Overall Progress.
- Current Processing Stage.
- Completed Modules.
- Pending Modules.
- Failed Modules.
- Generated Records.
- Processing Duration.
- AI Token Usage.
- AI Generation Cost.
- Validation Results.
- Error Details.

Mỗi module có trạng thái xử lý riêng.

Progress phải lấy từ Backend Job thực tế, không sử dụng fake progress trên Frontend.

Sử dụng polling hoặc cơ chế realtime hiện có để cập nhật tiến độ.

## 19. Demo Dashboard & Reports

Sau khi khởi tạo thành công, khách hàng phải có thể xem ngay Dashboard và Reports có dữ liệu thực tế.

Bao gồm các báo cáo hiện có như:

- Total Procurement Spend.
- Annual Budget Utilization.
- Spending by Department.
- Spending by Category.
- Spending by Supplier.
- Monthly Procurement Trend.
- Year-over-Year Comparison.
- PR Status Distribution.
- RFQ Status Distribution.
- PO Status Distribution.
- Supplier Quotation Comparison.
- Procurement Savings.
- Top Purchased Items.
- Top Suppliers.
- Outstanding Transactions.

Toàn bộ chỉ số phải được tính từ Transaction Data, không hardcode Dashboard Metrics.

## 20. Demo Account & Customer Experience

Sau khi Tenant ở trạng thái READY:

- Khởi tạo tài khoản khách hàng.
- Gửi email invitation hoặc đường dẫn thiết lập mật khẩu.
- Cho phép đăng nhập vào môi trường Demo.
- Hiển thị Demo Environment Badge.
- Hiển thị thời hạn sử dụng.
- Cho phép trải nghiệm toàn bộ nghiệp vụ được cấp quyền.
- Cho phép tạo giao dịch mới trên dữ liệu Demo.
- Cho phép trải nghiệm các vai trò Buyer, Requester, Approver và Supplier nếu hệ thống hỗ trợ.

Không tự ý xây dựng lại toàn bộ cơ chế RBAC nếu hệ thống chưa có. Tuy nhiên, việc quản trị Demo Tenant và cô lập dữ liệu phải được bảo vệ ngay từ Backend.

## 21. Demo Tenant Lifecycle Management

Hỗ trợ quản lý vòng đời:

- Create.
- Generate.
- Activate.
- Extend.
- Suspend.
- Expire.
- Reset.
- Delete.

Khi hết hạn:

- Chặn quyền truy cập của tài khoản Demo.
- Giữ dữ liệu trong thời gian lưu trữ được cấu hình.
- Cho phép Admin gia hạn.
- Hỗ trợ cleanup thông qua Background Job.

Reset Demo Data phải có khả năng khôi phục bộ dữ liệu gốc dựa trên Blueprint đã lưu hoặc tạo Blueprint mới theo lựa chọn của Admin.

Không ảnh hưởng đến Tenant khác.

## 22. Security & Tenant Isolation

- Mỗi môi trường Demo sử dụng một Tenant ID độc lập.
- Phân biệt Demo Tenant và Production Tenant.
- Kiểm tra Tenant Context tại Backend.
- Cô lập Database Records, Cache, Queue, File Storage và Background Jobs.
- Không sử dụng dữ liệu thật của khách hàng khác để sinh Demo.
- Không gửi thông tin nhạy cảm hoặc thông tin xác thực vào AI Model.
- Không tạo thông tin liên hệ thật của các cá nhân hoặc nhà cung cấp ngoài hệ thống.
- Sử dụng dữ liệu giả lập có ý nghĩa.
- Chặn email, webhook, thanh toán và các tích hợp bên ngoài phát sinh từ dữ liệu Demo, ngoại trừ các thông báo cấp tài khoản được cho phép.
- Không cho phép Reset hoặc Delete nhầm Production Tenant.
- Ghi nhận Audit Log cho toàn bộ thao tác quản lý Demo.

## 23. Backend Implementation

Triển khai theo kiến trúc NestJS hiện tại.

Các thành phần đề xuất:

- DemoTenantModule.
- DemoTenantService.
- DemoProvisioningService.
- AIProviderService.
- BusinessScenarioGenerator.
- DataBlueprintGenerator.
- MasterDataGenerator.
- TransactionDataGenerator.
- GeneratorRegistry.
- DataIntegrityValidator.
- DemoGenerationProcessor.
- DemoLifecycleService.
- DemoNotificationService.

Các API đề xuất:

- POST /demo-tenants
- POST /demo-tenants/:id/blueprint
- POST /demo-tenants/:id/generate
- GET /demo-tenants
- GET /demo-tenants/:id
- GET /demo-tenants/:id/progress
- GET /demo-tenants/:id/coverage
- GET /demo-tenants/:id/summary
- POST /demo-tenants/:id/retry
- POST /demo-tenants/:id/cancel
- POST /demo-tenants/:id/reset
- POST /demo-tenants/:id/extend
- POST /demo-tenants/:id/suspend
- DELETE /demo-tenants/:id

Tên Module, Entity và API cần điều chỉnh theo convention thực tế của dự án.

## 24. Extensibility & Maintainability

- Không xây dựng một Seed Script khổng lồ chứa toàn bộ logic.
- Mỗi module có Generator độc lập.
- Có thể bổ sung Generator khi phát triển tính năng mới.
- Có thể bổ sung ngành hàng mà không cần thay đổi core engine.
- Lưu Blueprint Version.
- Lưu Generator Version.
- Lưu AI Model đã sử dụng.
- Lưu cấu hình khởi tạo.
- Lưu Random Seed để hỗ trợ tái tạo dữ liệu khi cần.
- Hỗ trợ kiểm soát chi phí AI theo từng Demo Request.
- Hỗ trợ theo dõi thời gian xử lý của từng module.

## 25. Implementation Deliverables

Trước khi triển khai, thực hiện review toàn bộ codebase và cung cấp:

1. Current System Analysis.
2. Database Entity Inventory.
3. Module Coverage Matrix.
4. Entity Dependency Mapping.
5. AI Generation Architecture.
6. Database Changes.
7. Backend Implementation Plan.
8. Frontend Implementation Plan.
9. Background Job Strategy.
10. Security & Tenant Isolation Strategy.

Sau khi review, triển khai hoàn chỉnh cả Backend và Frontend.

Không chỉ tạo UI hoặc Mock API. Tính năng phải thực sự khởi tạo được một môi trường Demo độc lập, có dữ liệu đầy đủ, nhất quán và có thể sử dụng end-to-end.

Kết quả cuối cùng: Admin chỉ cần khai báo thông tin khách hàng, lựa chọn ngành hàng, cấu hình Demo và nhấn Generate. Hệ thống tự động xây dựng một doanh nghiệp giả lập với đầy đủ lịch sử hoạt động mua sắm trong 3 năm, sẵn sàng để khách hàng trải nghiệm toàn bộ tính năng PMS.