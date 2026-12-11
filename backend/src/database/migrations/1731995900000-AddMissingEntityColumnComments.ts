import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the business-meaning column comments that were missing from six
 * entities (currencies, exchange rates, item-category assignments,
 * tenant seed runs, and the currency/expiry columns of purchase
 * requisitions/orders). Metadata only - no schema shape change.
 * down() restores the previous state (no comments) for these columns.
 */
export class AddMissingEntityColumnComments1731995900000 implements MigrationInterface {
  name = 'AddMissingEntityColumnComments1731995900000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Currencies (danh mục tiền tệ theo tenant)
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."id" IS 'Định danh duy nhất của tiền tệ trong danh mục.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."tenant_id" IS 'Tenant sở hữu danh mục tiền tệ này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."code" IS 'Mã tiền tệ ISO 4217 gồm 3 ký tự (ví dụ VND, USD, EUR).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."name" IS 'Tên tiền tệ dùng để hiển thị (ví dụ Việt Nam đồng).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."symbol" IS 'Ký hiệu tiền tệ ngắn dùng khi hiển thị số tiền (ví dụ ₫, $).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."decimal_places" IS 'Số chữ số thập phân của phần lẻ tiền tệ (VND: 0, USD/EUR: 2) để định dạng và làm tròn số tiền.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."status" IS 'Trạng thái sử dụng: chỉ tiền tệ active mới được chọn trên chứng từ mua hàng.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."created_at" IS 'Thời điểm tạo tiền tệ trong danh mục.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."updated_at" IS 'Thời điểm cập nhật tiền tệ gần nhất.';`,
    );
    // Currency exchange rates (tỷ giá hối đoái)
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."id" IS 'Định danh duy nhất của một tỷ giá hối đoái.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."tenant_id" IS 'Tenant sở hữu tỷ giá này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."from_currency_id" IS 'Tiền tệ gốc của cặp tỷ giá (số tiền trên chứng từ theo tiền tệ này).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."to_currency_id" IS 'Tiền tệ quy đổi đích của cặp tỷ giá (thường là tiền tệ cơ sở dùng để báo cáo).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."rate" IS 'Tỷ giá quy đổi: 1 đơn vị tiền tệ gốc bằng bấy nhiêu đơn vị tiền tệ đích.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."rate_date" IS 'Ngày hiệu lực của tỷ giá này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."source" IS 'Nguồn cung cấp tỷ giá (ví dụ nhập tay "manual" hoặc tên hệ thống bên thứ ba).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."created_at" IS 'Thời điểm tạo tỷ giá.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."updated_at" IS 'Thời điểm cập nhật tỷ giá gần nhất.';`,
    );
    // Item master categories (quan hệ hàng hóa - nhóm hàng)
    // NOTE: table is created by the NEXT migration (1731996000000), so guard
    // for fresh-database installs; that migration applies these comments itself.
    if (await queryRunner.hasTable('item_master_categories')) {
      await queryRunner.query(
        `COMMENT ON COLUMN "item_master_categories"."id" IS 'Định danh duy nhất của một quan hệ hàng hóa – nhóm hàng.';`,
      );
      await queryRunner.query(
        `COMMENT ON COLUMN "item_master_categories"."item_master_id" IS 'Định danh hàng hóa trong danh mục được xếp vào nhóm hàng.';`,
      );
      await queryRunner.query(
        `COMMENT ON COLUMN "item_master_categories"."category_id" IS 'Định danh nhóm hàng mà hàng hóa thuộc về.';`,
      );
    }
    // Tenant seed runs (lượt chạy dữ liệu mẫu)
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."id" IS 'Định danh duy nhất của một lượt chạy dữ liệu mẫu.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."tenant_id" IS 'Tenant được nạp dữ liệu mẫu vào.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."seed_key" IS 'Định danh bộ dữ liệu mẫu (ví dụ kịch bản FMCG) để chống chạy trùng.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."seed_version" IS 'Phiên bản của bộ dữ liệu mẫu; tăng khi nội dung seed thay đổi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."scenario" IS 'Tên kịch bản dữ liệu mẫu của lượt chạy này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."status" IS 'Trạng thái lượt chạy seed: pending → running → completed/failed/blocked.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."correlation_id" IS 'Mã tương quan để tra cứu toàn bộ nhật ký của lượt seed này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."report" IS 'Báo cáo kết quả seed dạng JSON (số bản ghi đã tạo, cảnh báo, lỗi nếu có).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."started_at" IS 'Thời điểm bắt đầu chạy seed (trống khi chưa bắt đầu).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."completed_at" IS 'Thời điểm lượt seed kết thúc (thành công hay thất bại).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."created_at" IS 'Thời điểm tạo bản ghi lượt chạy seed.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."updated_at" IS 'Thời điểm cập nhật lượt chạy seed gần nhất.';`,
    );
    // Purchase requisitions (bổ sung cột tiền tệ/loại hình/hết hạn)
    // requisition_type column is added by 1731996000000 — guard for fresh installs.
    if (
      await queryRunner.hasColumn('purchase_requisitions', 'requisition_type')
    ) {
      await queryRunner.query(
        `COMMENT ON COLUMN "purchase_requisitions"."requisition_type" IS 'Loại yêu cầu mua hàng: hàng hóa (goods), dịch vụ (service) hoặc hỗn hợp cả hai (mixed).';`,
      );
    }
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."currency" IS 'Mã tiền tệ giao dịch của yêu cầu (giá trị trên các dòng tính theo tiền tệ này).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."base_currency" IS 'Tiền tệ cơ sở dùng để quy đổi và báo cáo (thường là VND) cho yêu cầu.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."exchange_rate" IS 'Tỷ giá quy đổi từ tiền tệ giao dịch sang tiền tệ cơ sở áp dụng cho yêu cầu này (1 khi trùng tiền tệ).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."exchange_rate_date" IS 'Ngày hiệu lực của tỷ giá quy đổi đã áp dụng cho yêu cầu.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."exchange_rate_source" IS 'Nguồn cung cấp tỷ giá đã áp dụng (ví dụ nhập tay, cùng tiền tệ, hoặc tên hệ thống tỷ giá).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."expires_at" IS 'Ngày hết hạn hiệu lực của yêu cầu; quá ngày này yêu cầu không còn được xử lý tiếp.';`,
    );
    // Purchase orders (bổ sung cột tiền tệ cơ sở/tỷ giá)
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_orders"."base_currency" IS 'Tiền tệ cơ sở dùng để quy đổi và báo cáo (thường là VND) cho đơn mua hàng.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_orders"."exchange_rate" IS 'Tỷ giá quy đổi từ tiền tệ giao dịch sang tiền tệ cơ sở áp dụng cho đơn này (1 khi trùng tiền tệ); nhân tổng tiền tệ giao dịch ra giá trị tương đương tiền tệ cơ sở.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_orders"."exchange_rate_date" IS 'Ngày hiệu lực của tỷ giá quy đổi đã áp dụng cho đơn mua hàng.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_orders"."exchange_rate_source" IS 'Nguồn cung cấp tỷ giá đã áp dụng (ví dụ nhập tay, cùng tiền tệ, hoặc tên hệ thống tỷ giá).';`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Currencies (danh mục tiền tệ theo tenant)
    await queryRunner.query(`COMMENT ON COLUMN "currencies"."id" IS NULL;`);
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."tenant_id" IS NULL;`,
    );
    await queryRunner.query(`COMMENT ON COLUMN "currencies"."code" IS NULL;`);
    await queryRunner.query(`COMMENT ON COLUMN "currencies"."name" IS NULL;`);
    await queryRunner.query(`COMMENT ON COLUMN "currencies"."symbol" IS NULL;`);
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."decimal_places" IS NULL;`,
    );
    await queryRunner.query(`COMMENT ON COLUMN "currencies"."status" IS NULL;`);
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."created_at" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currencies"."updated_at" IS NULL;`,
    );
    // Currency exchange rates (tỷ giá hối đoái)
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."id" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."tenant_id" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."from_currency_id" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."to_currency_id" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."rate" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."rate_date" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."source" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."created_at" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "currency_exchange_rates"."updated_at" IS NULL;`,
    );
    // Item master categories (quan hệ hàng hóa - nhóm hàng)
    if (await queryRunner.hasTable('item_master_categories')) {
      await queryRunner.query(
        `COMMENT ON COLUMN "item_master_categories"."id" IS NULL;`,
      );
      await queryRunner.query(
        `COMMENT ON COLUMN "item_master_categories"."item_master_id" IS NULL;`,
      );
      await queryRunner.query(
        `COMMENT ON COLUMN "item_master_categories"."category_id" IS NULL;`,
      );
    }
    // Tenant seed runs (lượt chạy dữ liệu mẫu)
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."id" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."tenant_id" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."seed_key" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."seed_version" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."scenario" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."status" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."correlation_id" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."report" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."started_at" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."completed_at" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."created_at" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "tenant_seed_runs"."updated_at" IS NULL;`,
    );
    // Purchase requisitions (bổ sung cột tiền tệ/loại hình/hết hạn)
    if (
      await queryRunner.hasColumn('purchase_requisitions', 'requisition_type')
    ) {
      await queryRunner.query(
        `COMMENT ON COLUMN "purchase_requisitions"."requisition_type" IS NULL;`,
      );
    }
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."currency" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."base_currency" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."exchange_rate" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."exchange_rate_date" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."exchange_rate_source" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."expires_at" IS NULL;`,
    );
    // Purchase orders (bổ sung cột tiền tệ cơ sở/tỷ giá)
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_orders"."base_currency" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_orders"."exchange_rate" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_orders"."exchange_rate_date" IS NULL;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_orders"."exchange_rate_source" IS NULL;`,
    );
  }
}
