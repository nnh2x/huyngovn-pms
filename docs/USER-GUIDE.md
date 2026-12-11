# procura (PMS) — Hướng dẫn sử dụng

| Thuộc tính | Giá trị |
|---|---|
| Loại tài liệu | Business Analysis (BA), User Guide |
| Đối tượng | Nhân viên mua hàng, người phê duyệt, quản trị dữ liệu và nhà cung cấp |
| Phiên bản | 1.0 |
| Ngày cập nhật | 11/12/2026 |
| Trạng thái | Bản hướng dẫn theo các luồng đang có trên ứng dụng |

## 1. Mục đích

Tài liệu hướng dẫn người dùng thao tác trên procura, hệ thống quản lý quy trình mua sắm của doanh nghiệp. Một hồ sơ mua sắm được theo dõi xuyên suốt từ yêu cầu mua hàng (PR), phê duyệt, lấy báo giá (RFQ/RFP), đơn đặt hàng (PO), nhận hàng (GRN) đến hóa đơn nhà cung cấp và đối chiếu.

Tài liệu mô tả cách sử dụng sản phẩm ở mức nghiệp vụ. Quyền thực hiện từng thao tác phụ thuộc vai trò tài khoản, cấu hình tenant và trạng thái chứng từ. Các nút hoặc dữ liệu có thể khác nhau giữa môi trường demo và môi trường vận hành.

## 2. Phạm vi chức năng

| Phân hệ | Người dùng chính | Mục đích |
|---|---|---|
| Tổng quan | Buyer, Supplier | Theo dõi chỉ số và công việc liên quan đến vai trò |
| Yêu cầu mua hàng (PR) | Buyer, requester | Khởi tạo nhu cầu, khai báo dòng hàng/dịch vụ, ngân sách và thông tin giao hàng |
| Phê duyệt | Approver, requester | Xử lý tác vụ phê duyệt, xem tiến độ và lịch sử |
| RFQ/RFP và báo giá | Buyer, Supplier | Mời nhà cung cấp, tiếp nhận báo giá, đánh giá và chọn nhà cung cấp |
| Đơn đặt hàng (PO) | Buyer, Supplier | Phát hành và theo dõi cam kết mua hàng, xác nhận và giao hàng |
| Nhận hàng (GRN) | Buyer, kho/nhận hàng | Ghi nhận số lượng thực nhận theo PO |
| Hóa đơn và đối chiếu | Buyer, kế toán | Theo dõi hóa đơn và so sánh với PO, GRN |
| Ngân sách và báo cáo | Buyer, finance | Theo dõi ngân sách, số liệu mua sắm và lịch sử |
| Dữ liệu chủ | Buyer admin | Quản lý danh mục dùng chung và cấu hình quy trình |
| Portal nhà cung cấp | Supplier | Tiếp nhận lời mời, lập báo giá và xác nhận PO |

## 3. Vai trò và trách nhiệm

| Vai trò nghiệp vụ | Trách nhiệm điển hình |
|---|---|
| Người yêu cầu (Requester) | Tạo PR, nhập nhu cầu và gửi phê duyệt; bổ sung hoặc điều chỉnh hồ sơ khi được trả lại |
| Nhân viên mua hàng (Buyer) | Theo dõi PR, tạo RFQ/RFP, quản lý nhà cung cấp và báo giá, thực hiện bước trao thầu/PO theo quyền được cấp |
| Người phê duyệt (Approver) | Xem hồ sơ và quyết định phê duyệt, từ chối hoặc trả lại theo quyền và luồng áp dụng |
| Nhân viên kho/nhận hàng | Ghi nhận giao nhận và lập GRN theo PO |
| Kế toán/Finance | Theo dõi hóa đơn, kết quả đối chiếu và thông tin thanh toán được phân quyền |
| Quản trị dữ liệu mua sắm | Quản lý nhân viên, cơ cấu tổ chức, ngân sách, danh mục, nhà cung cấp và workflow |
| Nhà cung cấp (Supplier) | Nhận lời mời, gửi/cập nhật báo giá, xem PO và phản hồi xác nhận |

Một người có thể đảm nhiệm nhiều vai trò nếu được cấp quyền tương ứng. Tài khoản buyer và supplier truy cập hai portal riêng; portal không đúng với phiên đăng nhập sẽ chuyển người dùng về trang chính của portal được cấp.

## 4. Bắt đầu sử dụng

### 4.1 Đăng nhập

1. Mở địa chỉ ứng dụng do quản trị viên cung cấp.
2. Chọn ngôn ngữ Tiếng Việt hoặc English.
3. Chọn portal Buyer hoặc Supplier phù hợp với tài khoản.
4. Nhập email và mật khẩu, sau đó chọn **Đăng nhập**.
5. Nếu hệ thống yêu cầu đổi mật khẩu, hoàn tất bước đổi mật khẩu trước khi tiếp tục.

Tài khoản cần thuộc tenant của doanh nghiệp. Nếu không đăng nhập được, kiểm tra portal đã chọn, email, mật khẩu và trạng thái tài khoản; liên hệ quản trị viên tenant nếu vẫn gặp lỗi. Không chia sẻ mật khẩu hoặc thông tin phiên đăng nhập.

### 4.2 Điều hướng và tiện ích

- Menu Buyer gồm Tổng quan, PR, Phê duyệt, RFQ, RFP, Báo giá, Đánh giá, PO, GRN, Đối chiếu hóa đơn, Ngân sách, Báo cáo và Dữ liệu chủ.
- Menu Supplier gồm Tổng quan, Lời mời, Báo giá và PO.
- Dùng bộ lọc, tìm kiếm và phân trang để thu hẹp danh sách. Mở một dòng để xem chi tiết chứng từ.
- Có thể đổi ngôn ngữ và giao diện sáng/tối trong tiện ích người dùng nếu được bật.
- Quyền truy cập được giới hạn theo portal, vai trò và tenant; không thể dùng URL để vượt quyền.

## 5. Quy trình mua sắm tổng quát

```text
Tạo PR → Gửi phê duyệt → Phê duyệt PR → Tạo RFQ/RFP
→ Mời nhà cung cấp → Nhận và đánh giá báo giá → Trao thầu
→ Tạo/phát hành PO → Nhà cung cấp xác nhận và giao hàng
→ Buyer lập GRN → Ghi nhận hóa đơn → Đối chiếu PO–GRN–hóa đơn
```

Không phải mọi PR đều cần sourcing; quy trình cụ thể tùy chính sách mua hàng và phê duyệt của doanh nghiệp. Mỗi bước chỉ khả dụng khi chứng từ đạt trạng thái và điều kiện nghiệp vụ tương ứng.

## 6. Hướng dẫn cho Buyer

### 6.1 Tạo và gửi yêu cầu mua hàng (PR)

1. Vào **Yêu cầu mua hàng** và chọn **Tạo yêu cầu**.
2. Nhập tiêu đề, đơn vị/cơ cấu tổ chức, ngày cần hàng và ghi chú theo yêu cầu.
3. Thêm các dòng hàng hóa, dịch vụ hoặc chi phí giao hàng. Chọn mặt hàng nếu có trong danh mục; nhập mô tả, số lượng, đơn giá, đơn vị tính và ngày cần hàng.
4. Chọn tài khoản ngân sách/kỳ ngân sách và thông tin giao nhận theo cấu hình. Nếu yêu cầu giao hàng đến nhiều địa điểm, phân bổ số lượng/phí giao hàng sao cho khớp với dòng hàng.
5. Kiểm tra tổng tiền, tiền tệ, thông tin giao hàng và cảnh báo ngân sách.
6. Lưu bản nháp hoặc chọn **Gửi phê duyệt**.
7. Mở chi tiết PR để theo dõi trạng thái, tiến độ phê duyệt và lịch sử.

**Lưu ý nghiệp vụ:** PR cần có dòng hàng hợp lệ và các trường bắt buộc theo cấu hình. Số lượng và đơn giá phải hợp lệ; phân bổ giao hàng phải cân bằng theo yêu cầu hệ thống. Số dư ngân sách hiển thị là thông tin hỗ trợ kiểm tra, còn khả năng gửi/phê duyệt phụ thuộc chính sách và quyền được cấu hình.

### 6.2 Xử lý PR được trả lại hoặc bị từ chối

- Nếu PR được trả lại, mở hồ sơ, đọc lý do/ghi chú của người xử lý, cập nhật thông tin rồi gửi lại theo quy trình.
- Nếu PR bị từ chối, xem lịch sử để biết người xử lý và lý do. Việc tạo yêu cầu mới hay điều chỉnh hồ sơ tuân theo quy định nội bộ.
- Không tạo PR trùng chỉ để né kết quả phê duyệt; trao đổi với người phê duyệt hoặc buyer phụ trách.

### 6.3 Xử lý hộp thư phê duyệt

1. Vào **Phê duyệt** và mở hàng đợi đang chờ xử lý.
2. Chọn tác vụ để xem chứng từ nguồn, dòng hàng, ngân sách và lịch sử liên quan.
3. Chọn hành động phù hợp: **Phê duyệt**, **Từ chối** hoặc **Trả lại**; nhập nhận xét nếu được yêu cầu.
4. Xác nhận hành động và kiểm tra trạng thái tác vụ sau khi hoàn tất.

Chỉ người có vai trò được giao cho bước hiện tại hoặc người được ủy quyền mới xử lý được tác vụ. Tác vụ đang chờ ở cấp phê duyệt hiện tại phải được hoàn tất trước khi luồng chuyển sang cấp tiếp theo. Nội dung thao tác được ghi nhận vào lịch sử.

### 6.4 Tạo RFQ/RFP và mời nhà cung cấp

1. Chọn **RFQ** cho yêu cầu báo giá hoặc **RFP** cho yêu cầu đề xuất có tiêu chí đánh giá.
2. Tạo sự kiện sourcing từ một hoặc nhiều PR đã được phê duyệt.
3. Chọn các dòng cần sourcing và khai báo phần giá trị/số lượng phân bổ. Không phân bổ vượt phần còn lại của dòng PR.
4. Nhập tiêu đề, hạn nhận phản hồi và các tiêu chí cần thiết. Với RFP, khai báo tiêu chí đánh giá theo cấu hình.
5. Lưu sự kiện; tiếp tục vào chi tiết sự kiện để quản lý danh sách nhà cung cấp và lời mời.
6. Theo dõi trạng thái lời mời và báo giá trong chi tiết sự kiện.

Chỉ PR đã được phê duyệt mới là nguồn hợp lệ. Quyền mời nhà cung cấp và sửa sự kiện phụ thuộc trạng thái sự kiện cùng vai trò Buyer.

### 6.5 Xem báo giá, đánh giá và trao thầu

1. Mở **Báo giá** hoặc chi tiết RFQ/RFP để xem phản hồi của từng nhà cung cấp.
2. Kiểm tra giá theo dòng, tiền tệ, điều kiện giao hàng, thời hạn hiệu lực và ghi chú nhà cung cấp.
3. Với RFP, nhập điểm theo tiêu chí đánh giá được thiết lập. Với RFQ, so sánh báo giá theo các thông tin thương mại khả dụng.
4. Xem bảng so sánh và lịch sử thương lượng nếu có.
5. Chọn nhà cung cấp/dòng được trao thầu và xác nhận kết quả theo quyền được cấp.

Kết quả đánh giá nên dựa trên tiêu chí đã công bố, ngân sách, yêu cầu kỹ thuật và điều kiện thương mại. Hệ thống lưu liên kết giữa dòng PR, báo giá và kết quả trao thầu để duy trì truy vết.

### 6.6 Theo dõi và xử lý PO

1. Vào **Đơn đặt hàng** để lọc theo số PO, nhà cung cấp hoặc trạng thái.
2. Mở PO để kiểm tra dòng hàng, số lượng, giá, thuế, tổng tiền, địa điểm giao hàng và điều khoản thanh toán.
3. Theo dõi trạng thái phát hành, phản hồi xác nhận của nhà cung cấp, lịch giao, lịch sử thay đổi và các GRN liên quan.
4. Nếu nhà cung cấp gửi yêu cầu điều chỉnh ngày xác nhận, xem nội dung và phản hồi theo quyền được cấp.
5. Hủy PO chỉ khi được phép và sau khi xem các điều kiện chặn hủy trên màn hình. Các chứng từ đã nhận hàng hoặc hóa đơn liên quan có thể làm cho việc hủy toàn bộ PO không còn khả dụng.

PO được tạo từ kết quả trao thầu theo nguồn sourcing. Kiểm tra kỹ nội dung trước phát hành; PO là căn cứ để theo dõi giao nhận và đối chiếu hóa đơn.

### 6.7 Ghi nhận nhận hàng (GRN)

1. Vào **GRN / Biên nhận hàng hóa**, chọn **Tạo GRN**.
2. Chọn PO đã phát hành và địa điểm nhận hàng.
3. Kiểm tra các dòng PO được tải lên; nhập số lượng thực nhận và thông tin cần thiết.
4. Đối chiếu với chứng từ giao hàng thực tế, sau đó lưu/ghi nhận GRN.
5. Mở chi tiết GRN hoặc PO để theo dõi số lượng đã nhận và phần còn lại.

Chỉ PO đủ điều kiện (ví dụ trạng thái đã phát hành) được chọn để nhận hàng. Ghi nhận số lượng theo thực tế; không xác nhận hàng chưa nhận. Nếu nhận thiếu, nhận một phần hoặc có hàng trả lại, làm theo quy trình nội bộ và chức năng sẵn có của tenant.

### 6.8 Theo dõi hóa đơn và đối chiếu

1. Vào **Đối chiếu hóa đơn** để tìm hóa đơn theo nhà cung cấp, mã hóa đơn, PO hoặc trạng thái.
2. Mở hóa đơn để kiểm tra thông tin hóa đơn, PO tham chiếu, các GRN và kết quả đối chiếu.
3. Xem chênh lệch số lượng/giá trị giữa PO, GRN và hóa đơn; xử lý ngoại lệ theo quy trình kế toán.
4. Cập nhật hoặc chuyển bước tiếp theo chỉ khi vai trò được cấp và trạng thái cho phép.

Đối chiếu ba bên dùng PO, GRN và hóa đơn nhà cung cấp làm căn cứ. Kết quả đối chiếu không thay thế việc kiểm tra tính hợp lệ của hóa đơn hoặc phê duyệt thanh toán theo chính sách công ty.

### 6.9 Ngân sách, báo cáo và dữ liệu chủ

- **Ngân sách:** lọc theo kỳ/tài khoản để theo dõi hạn mức và số đã phân bổ, cam kết hoặc sử dụng theo dữ liệu được cấu hình.
- **Báo cáo:** chọn loại báo cáo, điều kiện lọc và khoảng thời gian; kiểm tra phạm vi dữ liệu trước khi sử dụng.
- **Dữ liệu chủ:** cập nhật mặt hàng, đơn vị tính, tiền tệ/tỷ giá, địa điểm giao nhận, trung tâm chi phí, cơ cấu tổ chức, kỳ/tài khoản ngân sách, hồ sơ công ty, cấu hình mua sắm, workflow phê duyệt, nhân viên, ủy quyền và nhà cung cấp.
- Thay đổi dữ liệu chủ có thể ảnh hưởng đến chứng từ tạo mới và cách hệ thống định tuyến phê duyệt. Chỉ người quản trị được ủy quyền mới nên chỉnh sửa.

## 7. Hướng dẫn cho Supplier

### 7.1 Xử lý lời mời sourcing

1. Đăng nhập bằng portal **Supplier**.
2. Mở **Lời mời** và chọn sự kiện cần phản hồi.
3. Đọc yêu cầu, dòng hàng, hạn gửi và tài liệu/tiêu chí đi kèm.
4. Chấp nhận hoặc từ chối tham gia theo lựa chọn được hiển thị.

Nếu không thấy lời mời, kiểm tra đúng tài khoản nhà cung cấp và liên hệ Buyer đã gửi lời mời.

### 7.2 Lập và gửi báo giá

1. Vào **Báo giá**, mở báo giá tương ứng với lời mời.
2. Nhập đơn giá, số lượng/điều kiện theo từng dòng, thuế và thông tin thương mại được yêu cầu.
3. Kiểm tra tổng tiền, thời hạn hiệu lực, điều kiện giao hàng và ghi chú.
4. Lưu bản nháp nếu cần tiếp tục sau; chọn gửi khi đã hoàn tất.
5. Theo dõi trạng thái báo giá và yêu cầu cập nhật nếu Buyer mở thương lượng/chỉnh sửa.

Sau khi gửi, cập nhật chỉ khả dụng nếu trạng thái sự kiện và quyền cho phép. Đảm bảo giá và điều kiện là chính xác trước khi gửi.

### 7.3 Xác nhận và thực hiện PO

1. Vào **Đơn đặt hàng**, mở PO do Buyer phát hành.
2. Kiểm tra các dòng, số lượng, giá, ngày giao và điều kiện.
3. Gửi xác nhận hoặc phản hồi ngày giao/đề xuất điều chỉnh nếu chức năng được bật.
4. Theo dõi lịch giao và trao đổi với Buyer về thay đổi phát sinh.

Nhà cung cấp chỉ xem được dữ liệu được liên kết với tài khoản/tenant của mình. Việc xác nhận PO không thay thế việc thực hiện giao hàng và cung cấp chứng từ theo hợp đồng.

## 8. Trạng thái và thuật ngữ

Tên trạng thái hiển thị có thể được dịch theo ngôn ngữ và khác nhau tùy loại chứng từ. Dùng trạng thái trên màn hình chi tiết làm nguồn thông tin hiện hành.

| Thuật ngữ | Diễn giải |
|---|---|
| PR | Purchase Requisition, yêu cầu mua hàng nội bộ |
| RFQ | Request for Quotation, yêu cầu báo giá |
| RFP | Request for Proposal, yêu cầu đề xuất có đánh giá theo tiêu chí |
| PO | Purchase Order, đơn đặt hàng gửi nhà cung cấp |
| GRN | Goods Receipt Note, chứng từ ghi nhận nhận hàng |
| Three-way match | Đối chiếu PO, GRN và hóa đơn nhà cung cấp |
| Draft | Bản nháp, chưa gửi hoặc chưa hoàn tất bước nghiệp vụ |
| Pending approval | Đang chờ xử lý phê duyệt |
| Approved | Đã được phê duyệt tại bước/luồng tương ứng |
| Returned | Được trả lại để bổ sung hoặc chỉnh sửa |
| Rejected | Bị từ chối theo quyết định phê duyệt |
| Issued | PO đã phát hành |

Một trạng thái ở chứng từ nguồn không nhất thiết tự động thay đổi trạng thái ở mọi chứng từ liên quan. Kiểm tra lịch sử và tài liệu liên kết để xác nhận bước đã hoàn tất.

## 9. Xử lý sự cố thường gặp

| Tình huống | Cách kiểm tra/xử lý |
|---|---|
| Không đăng nhập được | Xác nhận portal, email, mật khẩu và tenant; liên hệ quản trị viên nếu tài khoản bị khóa hoặc chưa được cấp |
| Không thấy menu hoặc nút thao tác | Kiểm tra đang ở đúng portal; quyền và trạng thái chứng từ có thể không cho phép hành động |
| Không gửi được PR | Rà soát trường bắt buộc, dòng hàng, ngày, ngân sách và phân bổ giao nhận; đọc thông báo lỗi trên màn hình |
| PR không xuất hiện trong danh sách phê duyệt | Xác nhận PR đã gửi, workflow đã được cấu hình và người dùng là approver của bước hiện tại hoặc người được ủy quyền |
| Không tạo được RFQ/RFP từ PR | Xác nhận PR đã approved và còn số lượng/giá trị chưa phân bổ cho sourcing |
| Không thấy PO khi tạo GRN | Chỉ PO đủ điều kiện mới hiện; kiểm tra PO đã phát hành và đúng tenant |
| Báo giá hoặc lời mời không xuất hiện | Kiểm tra tài khoản supplier được mời, trạng thái sự kiện, hạn phản hồi và tenant |
| Có chênh lệch khi đối chiếu hóa đơn | So sánh dòng PO, số lượng GRN và hóa đơn; ghi nhận ngoại lệ và chuyển đúng nhóm xử lý |
| Dữ liệu không tải hoặc hiện lỗi kết nối | Tải lại trang một lần; nếu tiếp tục, ghi lại thời điểm, mã chứng từ và ảnh lỗi để gửi hỗ trợ |

Không gửi mật khẩu, access token hoặc dữ liệu nhạy cảm qua kênh hỗ trợ không được phê duyệt.

## 10. Phạm vi và giới hạn tài liệu

- Hướng dẫn được lập dựa trên các route và màn hình frontend đang có trong repository tại ngày cập nhật. Quyền, tên trường, trạng thái và cấu hình thật phụ thuộc tenant triển khai.
- Một số màn hình hoặc dữ liệu ở môi trường preview có thể dùng dữ liệu mock. Khi thấy nhãn Preview/Mock, không xem dữ liệu đó là giao dịch thật.
- Thanh toán, hoàn trả, sửa đổi PO, báo cáo và một số ngoại lệ có thể có quy trình hoặc quyền riêng; tài liệu này chỉ mô tả những thao tác có thể kiểm chứng trên giao diện hiện có.
- User Guide này không thay thế chính sách mua sắm, phê duyệt, kế toán, hợp đồng hoặc tài liệu yêu cầu nghiệp vụ được doanh nghiệp phê duyệt.

## 11. Tham chiếu

- [Mô tả sản phẩm](../frontend/PRODUCT.md)
- [README dự án](../README.md)
- [Danh mục spec snapshots](specs/README.md)
- [PMS-46 — Tạo và cập nhật PR](specs/PMS-46-pr-create-update.md)
- [PMS-43 — Hành động phê duyệt](specs/PMS-43-approval-actions.md)
- [PMS-49 — Tạo RFQ/RFP từ PR](specs/PMS-49-rfq-from-pr.md)
- [PMS-56 — Tạo PO từ kết quả trao thầu](specs/PMS-56-create-po-from-award.md)
