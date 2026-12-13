import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Procurement Terms master data (payment methods/terms/schedules,
 * shipping methods, delivery terms), negotiation term revisions, and
 * JSON snapshot columns on transaction tables (RFQ, quotation, PO) so
 * issued transactions keep their agreed terms independent of later
 * master-data changes. Additive only.
 */
export class CreateProcurementTermsTables1731999500000 implements MigrationInterface {
  name = 'CreateProcurementTermsTables1731999500000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS payment_methods (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        code varchar(64) NOT NULL,
        name varchar(255) NOT NULL,
        description text,
        sort_order integer NOT NULL DEFAULT 0,
        status varchar(16) NOT NULL DEFAULT 'active',
        created_by uuid,
        updated_by uuid,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT PK_payment_methods PRIMARY KEY (id),
        CONSTRAINT UQ_payment_methods_tenant_code UNIQUE (tenant_id, code),
        CONSTRAINT FK_payment_methods_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
      );
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS shipping_methods (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        code varchar(64) NOT NULL,
        name varchar(255) NOT NULL,
        description text,
        sort_order integer NOT NULL DEFAULT 0,
        status varchar(16) NOT NULL DEFAULT 'active',
        created_by uuid,
        updated_by uuid,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT PK_shipping_methods PRIMARY KEY (id),
        CONSTRAINT UQ_shipping_methods_tenant_code UNIQUE (tenant_id, code),
        CONSTRAINT FK_shipping_methods_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
      );
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS payment_terms (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        code varchar(64) NOT NULL,
        name varchar(255) NOT NULL,
        description text,
        payment_type varchar(16) NOT NULL DEFAULT 'single',
        payment_method_id uuid NOT NULL,
        early_payment_discount decimal(8,2),
        early_payment_days integer,
        additional_terms text,
        is_default boolean NOT NULL DEFAULT false,
        status varchar(16) NOT NULL DEFAULT 'active',
        created_by uuid,
        updated_by uuid,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT PK_payment_terms PRIMARY KEY (id),
        CONSTRAINT UQ_payment_terms_tenant_code UNIQUE (tenant_id, code),
        CONSTRAINT FK_payment_terms_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT FK_payment_terms_method FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE RESTRICT
      );
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS UQ_payment_terms_one_default
        ON payment_terms (tenant_id) WHERE is_default;
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS payment_term_schedules (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        payment_term_id uuid NOT NULL,
        sequence integer NOT NULL,
        milestone_name varchar(255) NOT NULL,
        payment_percentage decimal(8,2) NOT NULL,
        payment_trigger varchar(32) NOT NULL,
        custom_trigger_description text,
        due_days integer NOT NULL DEFAULT 0,
        remark text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT PK_payment_term_schedules PRIMARY KEY (id),
        CONSTRAINT UQ_payment_term_schedules_seq UNIQUE (payment_term_id, sequence),
        CONSTRAINT FK_pts_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT FK_pts_term FOREIGN KEY (payment_term_id) REFERENCES payment_terms(id) ON DELETE CASCADE
      );
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS delivery_terms (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        code varchar(64) NOT NULL,
        name varchar(255) NOT NULL,
        description text,
        lead_time_days integer,
        lead_time_unit varchar(16),
        lead_time_basis varchar(32),
        lead_time_trigger varchar(32),
        shipping_method_id uuid,
        freight_responsibility varchar(16) NOT NULL DEFAULT 'supplier',
        shipping_cost_type varchar(32) NOT NULL DEFAULT 'separate_charge',
        allow_partial_delivery boolean NOT NULL DEFAULT false,
        allow_early_delivery boolean NOT NULL DEFAULT false,
        shipping_insurance_required boolean NOT NULL DEFAULT false,
        packaging_requirements text,
        inspection_required boolean NOT NULL DEFAULT false,
        delivery_instructions text,
        additional_terms text,
        is_default boolean NOT NULL DEFAULT false,
        status varchar(16) NOT NULL DEFAULT 'active',
        created_by uuid,
        updated_by uuid,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT PK_delivery_terms PRIMARY KEY (id),
        CONSTRAINT UQ_delivery_terms_tenant_code UNIQUE (tenant_id, code),
        CONSTRAINT FK_delivery_terms_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT FK_delivery_terms_method FOREIGN KEY (shipping_method_id) REFERENCES shipping_methods(id) ON DELETE RESTRICT
      );
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS UQ_delivery_terms_one_default
        ON delivery_terms (tenant_id) WHERE is_default;
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS negotiation_term_revisions (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        supplier_quotation_id uuid NOT NULL,
        negotiation_id uuid,
        term_type varchar(16) NOT NULL,
        field_key varchar(64) NOT NULL,
        initial_value jsonb,
        supplier_proposed_value jsonb,
        buyer_proposed_value jsonb,
        agreed_value jsonb,
        status varchar(16) NOT NULL DEFAULT 'pending',
        remark text,
        created_by uuid,
        updated_by uuid,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT PK_negotiation_term_revisions PRIMARY KEY (id),
        CONSTRAINT FK_ntr_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT FK_ntr_quotation FOREIGN KEY (supplier_quotation_id) REFERENCES supplier_quotations(id) ON DELETE CASCADE,
        CONSTRAINT FK_ntr_negotiation FOREIGN KEY (negotiation_id) REFERENCES supplier_quotation_negotiations(id) ON DELETE SET NULL
      );
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_ntr_quotation ON negotiation_term_revisions (supplier_quotation_id);`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_payment_terms_tenant_status ON payment_terms (tenant_id, status);`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_delivery_terms_tenant_status ON delivery_terms (tenant_id, status);`,
    );
    await queryRunner.query(
      `ALTER TABLE sourcing_events ADD COLUMN IF NOT EXISTS payment_terms_snapshot jsonb;`,
    );
    await queryRunner.query(
      `ALTER TABLE sourcing_events ADD COLUMN IF NOT EXISTS delivery_terms_snapshot jsonb;`,
    );
    await queryRunner.query(
      `ALTER TABLE sourcing_event_lines ADD COLUMN IF NOT EXISTS delivery_terms_snapshot jsonb;`,
    );
    await queryRunner.query(
      `ALTER TABLE supplier_quotations ADD COLUMN IF NOT EXISTS payment_terms_response jsonb;`,
    );
    await queryRunner.query(
      `ALTER TABLE supplier_quotations ADD COLUMN IF NOT EXISTS delivery_terms_response jsonb;`,
    );
    await queryRunner.query(
      `ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS payment_terms_snapshot jsonb;`,
    );
    await queryRunner.query(
      `ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS delivery_terms_snapshot jsonb;`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_methods.id IS 'Định danh duy nhất của phương thức thanh toán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_methods.tenant_id IS 'Tenant sở hữu và phân vùng dữ liệu của bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_methods.code IS 'Mã phương thức thanh toán, duy nhất trong tenant.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_methods.name IS 'Tên phương thức thanh toán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_methods.description IS 'Mô tả bổ sung về phương thức thanh toán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_methods.sort_order IS 'Thứ tự hiển thị trong danh mục.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_methods.status IS 'Trạng thái sử dụng: active hoặc inactive.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_methods.created_by IS 'Người dùng tạo bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_methods.updated_by IS 'Người dùng cập nhật bản ghi gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_methods.created_at IS 'Thời điểm tạo bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_methods.updated_at IS 'Thời điểm cập nhật bản ghi gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN shipping_methods.id IS 'Định danh duy nhất của phương thức vận chuyển.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN shipping_methods.tenant_id IS 'Tenant sở hữu và phân vùng dữ liệu của bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN shipping_methods.code IS 'Mã phương thức vận chuyển, duy nhất trong tenant.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN shipping_methods.name IS 'Tên phương thức vận chuyển.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN shipping_methods.description IS 'Mô tả bổ sung về phương thức vận chuyển.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN shipping_methods.sort_order IS 'Thứ tự hiển thị trong danh mục.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN shipping_methods.status IS 'Trạng thái sử dụng: active hoặc inactive.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN shipping_methods.created_by IS 'Người dùng tạo bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN shipping_methods.updated_by IS 'Người dùng cập nhật bản ghi gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN shipping_methods.created_at IS 'Thời điểm tạo bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN shipping_methods.updated_at IS 'Thời điểm cập nhật bản ghi gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.id IS 'Định danh duy nhất của điều kiện thanh toán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.tenant_id IS 'Tenant sở hữu và phân vùng dữ liệu của bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.code IS 'Mã điều kiện thanh toán, duy nhất trong tenant.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.name IS 'Tên điều kiện thanh toán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.description IS 'Mô tả điều kiện thanh toán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.payment_type IS 'Loại thanh toán: single hoặc installment.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.payment_method_id IS 'Định danh phương thức thanh toán áp dụng.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.early_payment_discount IS 'Chiết khấu thanh toán sớm (%) trong khoảng 0-100.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.early_payment_days IS 'Số ngày hưởng chiết khấu sớm; bắt buộc > 0 khi có chiết khấu.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.additional_terms IS 'Điều khoản thanh toán bổ sung.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.is_default IS 'Điều kiện mặc định của tenant; mỗi tenant tối đa một bản ghi mặc định và phải ở trạng thái active.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.status IS 'Trạng thái sử dụng: active hoặc inactive.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.created_by IS 'Người dùng tạo bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.updated_by IS 'Người dùng cập nhật bản ghi gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.created_at IS 'Thời điểm tạo bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_terms.updated_at IS 'Thời điểm cập nhật bản ghi gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_term_schedules.id IS 'Định danh duy nhất của đợt thanh toán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_term_schedules.tenant_id IS 'Tenant sở hữu và phân vùng dữ liệu của bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_term_schedules.payment_term_id IS 'Định danh điều kiện thanh toán chứa đợt này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_term_schedules.sequence IS 'Thứ tự của đợt thanh toán trong lịch thanh toán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_term_schedules.milestone_name IS 'Tên đợt thanh toán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_term_schedules.payment_percentage IS 'Tỷ lệ thanh toán của đợt này (%); tổng các đợt phải bằng 100%.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_term_schedules.payment_trigger IS 'Sự kiện kích hoạt thanh toán của đợt này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_term_schedules.custom_trigger_description IS 'Mô tả sự kiện kích hoạt khi payment_trigger = custom.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_term_schedules.due_days IS 'Số ngày đến hạn sau sự kiện kích hoạt (không âm).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_term_schedules.remark IS 'Ghi chú của đợt thanh toán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_term_schedules.created_at IS 'Thời điểm tạo bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN payment_term_schedules.updated_at IS 'Thời điểm cập nhật bản ghi gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.id IS 'Định danh duy nhất của điều kiện giao hàng.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.tenant_id IS 'Tenant sở hữu và phân vùng dữ liệu của bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.code IS 'Mã điều kiện giao hàng, duy nhất trong tenant.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.name IS 'Tên điều kiện giao hàng.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.description IS 'Mô tả điều kiện giao hàng.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.lead_time_days IS 'Thời gian cung ứng; để trống khi giao theo lịch thỏa thuận.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.lead_time_unit IS 'Đơn vị thời gian cung ứng: day, week hoặc month.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.lead_time_basis IS 'Cơ sở tính thời gian cung ứng: calendar_days hoặc working_days.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.lead_time_trigger IS 'Mốc bắt đầu tính thời gian cung ứng.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.shipping_method_id IS 'Định danh phương thức vận chuyển áp dụng.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.freight_responsibility IS 'Bên chịu chi phí vận chuyển: buyer, supplier hoặc shared.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.shipping_cost_type IS 'Cách tính phí vận chuyển.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.allow_partial_delivery IS 'Cho phép giao hàng nhiều đợt hay không.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.allow_early_delivery IS 'Cho phép giao hàng sớm hay không.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.shipping_insurance_required IS 'Có yêu cầu bảo hiểm vận chuyển hay không.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.packaging_requirements IS 'Yêu cầu đóng gói hàng hóa.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.inspection_required IS 'Có yêu cầu kiểm tra hàng hóa khi nhận hàng hay không.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.delivery_instructions IS 'Hướng dẫn giao hàng.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.additional_terms IS 'Điều khoản giao hàng bổ sung.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.is_default IS 'Điều kiện mặc định của tenant; mỗi tenant tối đa một bản ghi mặc định và phải ở trạng thái active.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.status IS 'Trạng thái sử dụng: active hoặc inactive.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.created_by IS 'Người dùng tạo bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.updated_by IS 'Người dùng cập nhật bản ghi gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.created_at IS 'Thời điểm tạo bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN delivery_terms.updated_at IS 'Thời điểm cập nhật bản ghi gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.id IS 'Định danh duy nhất của bản ghi đàm phán điều khoản.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.tenant_id IS 'Tenant sở hữu và phân vùng dữ liệu của bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.supplier_quotation_id IS 'Định danh báo giá của Supplier thuộc vòng đàm phán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.negotiation_id IS 'Định danh vòng đàm phán liên kết; null nếu đàm phán điều khoản ngoài vòng giá hiện có.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.term_type IS 'Loại điều khoản: payment hoặc delivery.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.field_key IS 'Trường điều khoản được đàm phán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.initial_value IS 'Giá trị điều khoản ban đầu của Supplier khi nộp báo giá.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.supplier_proposed_value IS 'Giá trị Supplier đề xuất hoặc phản đề xuất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.buyer_proposed_value IS 'Giá trị Buyer đề xuất trong vòng đàm phán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.agreed_value IS 'Giá trị đã thống nhất cuối cùng (null khi chưa thống nhất).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.status IS 'Trạng thái xử lý: pending, accepted, rejected hoặc countered.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.remark IS 'Ghi chú của vòng đàm phán điều khoản.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.created_by IS 'Người dùng tạo bản ghi đàm phán.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.updated_by IS 'Người dùng cập nhật bản ghi gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.created_at IS 'Thời điểm tạo bản ghi.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN negotiation_term_revisions.updated_at IS 'Thời điểm cập nhật bản ghi gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN sourcing_events.payment_terms_snapshot IS 'Ảnh chụp điều kiện thanh toán Buyer yêu cầu tại thời điểm phát hành RFQ (kèm cấu hình bắt buộc/đàm phán/sai lệch).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN sourcing_events.delivery_terms_snapshot IS 'Ảnh chụp điều kiện giao hàng Buyer yêu cầu tại thời điểm phát hành RFQ (kèm cấu hình bắt buộc/đàm phán/sai lệch).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN sourcing_event_lines.delivery_terms_snapshot IS 'Ảnh chụp điều kiện giao hàng áp dụng cho dòng RFQ (override theo Item hoặc kế thừa từ header).';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN supplier_quotations.payment_terms_response IS 'Phản hồi điều kiện thanh toán của Supplier: trạng thái, giá trị đề xuất, giá trị đã thống nhất và ghi chú.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN supplier_quotations.delivery_terms_response IS 'Phản hồi điều kiện giao hàng của Supplier: trạng thái, giá trị đề xuất, giá trị đã thống nhất và ghi chú.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN purchase_orders.payment_terms_snapshot IS 'Điều kiện thanh toán đã thống nhất được kế thừa vào PO tại thời điểm tạo từ Award; độc lập với Master Data.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN purchase_orders.delivery_terms_snapshot IS 'Điều kiện giao hàng đã thống nhất được kế thừa vào PO tại thời điểm tạo từ Award; độc lập với Master Data.';`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE purchase_orders DROP COLUMN IF EXISTS delivery_terms_snapshot;`,
    );
    await queryRunner.query(
      `ALTER TABLE purchase_orders DROP COLUMN IF EXISTS payment_terms_snapshot;`,
    );
    await queryRunner.query(
      `ALTER TABLE supplier_quotations DROP COLUMN IF EXISTS delivery_terms_response;`,
    );
    await queryRunner.query(
      `ALTER TABLE supplier_quotations DROP COLUMN IF EXISTS payment_terms_response;`,
    );
    await queryRunner.query(
      `ALTER TABLE sourcing_event_lines DROP COLUMN IF EXISTS delivery_terms_snapshot;`,
    );
    await queryRunner.query(
      `ALTER TABLE sourcing_events DROP COLUMN IF EXISTS delivery_terms_snapshot;`,
    );
    await queryRunner.query(
      `ALTER TABLE sourcing_events DROP COLUMN IF EXISTS payment_terms_snapshot;`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS negotiation_term_revisions;`);
    await queryRunner.query(`DROP TABLE IF EXISTS delivery_terms;`);
    await queryRunner.query(`DROP TABLE IF EXISTS payment_term_schedules;`);
    await queryRunner.query(`DROP TABLE IF EXISTS payment_terms;`);
    await queryRunner.query(`DROP TABLE IF EXISTS shipping_methods;`);
    await queryRunner.query(`DROP TABLE IF EXISTS payment_methods;`);
  }
}
