import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * PR Item-Level RFQ Requirements integration tables + reuse of the shared
 * dynamic-response storage for supplier quotations:
 * - purchase_requisition_line_requirements: Buyer config per PR line
 * - rfq_line_requirements: snapshot inherited onto each RFQ line
 * - rfq_line_requirement_sources: RFQ requirement -> source PR line(s)
 * - quotation_line_requirement_responses: supplier response link per
 *   quotation line (answers/attachments stay in information_* tables)
 * Also relaxes information_responses.assignment_id/request_id to nullable
 * so quotation responses can exist without an Information Request.
 */
export class CreateRfqRequirementTables1731999100000 implements MigrationInterface {
  name = 'CreateRfqRequirementTables1731999100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS purchase_requisition_line_requirements (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        purchase_requisition_line_id uuid NOT NULL,
        template_id uuid NOT NULL,
        template_version_id uuid NOT NULL,
        requirement_level varchar(16) NOT NULL DEFAULT 'optional',
        field_overrides jsonb,
        buyer_instructions text,
        display_order integer NOT NULL DEFAULT 0,
        created_by uuid,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_by uuid,
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT PK_purchase_req_line_requirements PRIMARY KEY (id),
        CONSTRAINT UQ_pr_line_requirement_version UNIQUE (purchase_requisition_line_id, template_version_id),
        CONSTRAINT FK_prreq_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT FK_prreq_line FOREIGN KEY (purchase_requisition_line_id) REFERENCES purchase_requisition_lines(id) ON DELETE CASCADE,
        CONSTRAINT FK_prreq_template FOREIGN KEY (template_id) REFERENCES information_templates(id) ON DELETE RESTRICT,
        CONSTRAINT FK_prreq_version FOREIGN KEY (template_version_id) REFERENCES information_template_versions(id) ON DELETE RESTRICT,
        CONSTRAINT FK_prreq_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT FK_prreq_updater FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS rfq_line_requirements (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        rfq_line_id uuid NOT NULL,
        template_id uuid NOT NULL,
        template_version_id uuid NOT NULL,
        requirement_level varchar(16) NOT NULL DEFAULT 'optional',
        schema_snapshot jsonb NOT NULL,
        field_overrides jsonb,
        buyer_instructions text,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT PK_rfq_line_requirements PRIMARY KEY (id),
        CONSTRAINT UQ_rfq_line_requirement_version UNIQUE (rfq_line_id, template_version_id),
        CONSTRAINT FK_rfqreq_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT FK_rfqreq_line FOREIGN KEY (rfq_line_id) REFERENCES sourcing_event_lines(id) ON DELETE CASCADE,
        CONSTRAINT FK_rfqreq_template FOREIGN KEY (template_id) REFERENCES information_templates(id) ON DELETE RESTRICT,
        CONSTRAINT FK_rfqreq_version FOREIGN KEY (template_version_id) REFERENCES information_template_versions(id) ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS rfq_line_requirement_sources (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        rfq_line_requirement_id uuid NOT NULL,
        pr_line_requirement_id uuid,
        source_pr_line_id uuid NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT PK_rfq_line_requirement_sources PRIMARY KEY (id),
        CONSTRAINT FK_rfqsrc_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT FK_rfqsrc_requirement FOREIGN KEY (rfq_line_requirement_id) REFERENCES rfq_line_requirements(id) ON DELETE CASCADE,
        CONSTRAINT FK_rfqsrc_pr_requirement FOREIGN KEY (pr_line_requirement_id) REFERENCES purchase_requisition_line_requirements(id) ON DELETE SET NULL,
        CONSTRAINT FK_rfqsrc_pr_line FOREIGN KEY (source_pr_line_id) REFERENCES purchase_requisition_lines(id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS quotation_line_requirement_responses (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        quotation_line_id uuid NOT NULL,
        rfq_line_requirement_id uuid NOT NULL,
        response_id uuid,
        response_version_id uuid,
        completion_status varchar(24) NOT NULL DEFAULT 'not_started',
        document_review_status varchar(24) NOT NULL DEFAULT 'not_reviewed',
        submitted_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT PK_quotation_line_requirement_responses PRIMARY KEY (id),
        CONSTRAINT UQ_quotation_line_requirement UNIQUE (quotation_line_id, rfq_line_requirement_id),
        CONSTRAINT FK_quotreq_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT FK_quotreq_line FOREIGN KEY (quotation_line_id) REFERENCES supplier_quotation_lines(id) ON DELETE CASCADE,
        CONSTRAINT FK_quotreq_requirement FOREIGN KEY (rfq_line_requirement_id) REFERENCES rfq_line_requirements(id) ON DELETE CASCADE,
        CONSTRAINT FK_quotreq_response FOREIGN KEY (response_id) REFERENCES information_responses(id) ON DELETE SET NULL,
        CONSTRAINT FK_quotreq_response_version FOREIGN KEY (response_version_id) REFERENCES information_response_versions(id) ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS IDX_prreq_tenant_line
      ON purchase_requisition_line_requirements (tenant_id, purchase_requisition_line_id, display_order)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS IDX_rfqreq_tenant_line
      ON rfq_line_requirements (tenant_id, rfq_line_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS IDX_rfqsrc_requirement
      ON rfq_line_requirement_sources (rfq_line_requirement_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS IDX_quotreq_tenant_line
      ON quotation_line_requirement_responses (tenant_id, quotation_line_id)
    `);
    // Quotation responses reuse information_responses without an assignment/request.
    await queryRunner.query(
      `ALTER TABLE information_responses ALTER COLUMN assignment_id DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE information_responses ALTER COLUMN request_id DROP NOT NULL`,
    );

    const comments: Array<[string, string, string]> = [
      [
        'purchase_requisition_line_requirements',
        'tenant_id',
        'Tenant sở hữu bản ghi (phân vùng dữ liệu).',
      ],
      [
        'purchase_requisition_line_requirements',
        'purchase_requisition_line_id',
        'Dòng PR (purchase_requisition_lines) mà yêu cầu gắn vào.',
      ],
      [
        'purchase_requisition_line_requirements',
        'template_id',
        'Biểu mẫu RFQ_PR_ITEM_REQUIREMENT được chọn.',
      ],
      [
        'purchase_requisition_line_requirements',
        'template_version_id',
        'Phiên bản biểu mẫu đã chốt cho yêu cầu này.',
      ],
      [
        'purchase_requisition_line_requirements',
        'requirement_level',
        'Mức yêu cầu: required (bắt buộc) hoặc optional (tùy chọn).',
      ],
      [
        'purchase_requisition_line_requirements',
        'field_overrides',
        'Ghi đè Required/Optional theo từng field trong phạm vi PR Line (JSON: fieldKey -> {required}).',
      ],
      [
        'purchase_requisition_line_requirements',
        'buyer_instructions',
        'Hướng dẫn của Buyer hiển thị cho Supplier.',
      ],
      [
        'purchase_requisition_line_requirements',
        'display_order',
        'Thứ tự hiển thị yêu cầu trên dòng PR.',
      ],
      [
        'purchase_requisition_line_requirements',
        'created_by',
        'Người dùng tạo bản ghi.',
      ],
      [
        'purchase_requisition_line_requirements',
        'created_at',
        'Thời điểm tạo bản ghi.',
      ],
      [
        'purchase_requisition_line_requirements',
        'updated_by',
        'Người dùng cập nhật bản ghi gần nhất.',
      ],
      [
        'purchase_requisition_line_requirements',
        'updated_at',
        'Thời điểm cập nhật bản ghi gần nhất.',
      ],
      [
        'rfq_line_requirements',
        'tenant_id',
        'Tenant sở hữu bản ghi (phân vùng dữ liệu).',
      ],
      [
        'rfq_line_requirements',
        'rfq_line_id',
        'Dòng RFQ (sourcing_event_lines) mà yêu cầu được kế thừa vào.',
      ],
      ['rfq_line_requirements', 'template_id', 'Biểu mẫu nguồn của yêu cầu.'],
      [
        'rfq_line_requirements',
        'template_version_id',
        'Phiên bản biểu mẫu đã chốt tại thời điểm tạo RFQ (snapshot).',
      ],
      [
        'rfq_line_requirements',
        'requirement_level',
        'Mức yêu cầu: required (bắt buộc) hoặc optional (tùy chọn).',
      ],
      [
        'rfq_line_requirements',
        'schema_snapshot',
        'Ảnh chụp toàn bộ schema biểu mẫu tại thời điểm tạo RFQ (JSONB).',
      ],
      [
        'rfq_line_requirements',
        'field_overrides',
        'Ghi đè Required/Optional theo từng field đã hợp nhất từ các PR Line nguồn (JSON).',
      ],
      [
        'rfq_line_requirements',
        'buyer_instructions',
        'Hướng dẫn của Buyer hiển thị cho Supplier.',
      ],
      ['rfq_line_requirements', 'created_at', 'Thời điểm tạo bản ghi.'],
      [
        'rfq_line_requirement_sources',
        'tenant_id',
        'Tenant sở hữu bản ghi (phân vùng dữ liệu).',
      ],
      [
        'rfq_line_requirement_sources',
        'rfq_line_requirement_id',
        'Yêu cầu đã hợp nhất trên RFQ Line.',
      ],
      [
        'rfq_line_requirement_sources',
        'pr_line_requirement_id',
        'Cấu hình yêu cầu gốc trên PR Line.',
      ],
      [
        'rfq_line_requirement_sources',
        'source_pr_line_id',
        'Dòng PR nguồn (purchase_requisition_lines).',
      ],
      ['rfq_line_requirement_sources', 'created_at', 'Thời điểm tạo bản ghi.'],
      [
        'quotation_line_requirement_responses',
        'tenant_id',
        'Tenant sở hữu bản ghi (phân vùng dữ liệu).',
      ],
      [
        'quotation_line_requirement_responses',
        'quotation_line_id',
        'Dòng báo giá của Supplier (supplier_quotation_lines).',
      ],
      [
        'quotation_line_requirement_responses',
        'rfq_line_requirement_id',
        'Yêu cầu trên RFQ Line mà Supplier đang trả lời.',
      ],
      [
        'quotation_line_requirement_responses',
        'response_id',
        'Phản hồi động dùng chung (information_responses) của Supplier cho yêu cầu này.',
      ],
      [
        'quotation_line_requirement_responses',
        'response_version_id',
        'Phiên bản phản hồi đã nộp được khóa cùng quotation version.',
      ],
      [
        'quotation_line_requirement_responses',
        'completion_status',
        'Trạng thái hoàn thành biểu mẫu: not_started, in_progress, completed hoặc invalid.',
      ],
      [
        'quotation_line_requirement_responses',
        'document_review_status',
        'Trạng thái Buyer rà soát chứng từ: not_reviewed, accepted, rejected hoặc clarification_required.',
      ],
      [
        'quotation_line_requirement_responses',
        'submitted_at',
        'Thời điểm Supplier nộp phản hồi yêu cầu này.',
      ],
      [
        'quotation_line_requirement_responses',
        'created_at',
        'Thời điểm tạo bản ghi.',
      ],
      [
        'quotation_line_requirement_responses',
        'updated_at',
        'Thời điểm cập nhật bản ghi gần nhất.',
      ],
    ];
    for (const [table, column, comment] of comments) {
      await queryRunner.query(
        `COMMENT ON COLUMN "${table}"."${column}" IS '${comment.replaceAll("'", "''")}'`,
      );
    }
    await queryRunner.query(
      `COMMENT ON COLUMN "information_responses"."assignment_id" IS 'Assignment mà phản hồi trả lời (null đối với phản hồi báo giá theo yêu cầu RFQ).'`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "information_responses"."request_id" IS 'Yêu cầu của phản hồi (null đối với phản hồi báo giá theo yêu cầu RFQ).'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner
      .query(
        `ALTER TABLE information_responses ALTER COLUMN assignment_id SET NOT NULL`,
      )
      .catch(() => undefined);
    await queryRunner
      .query(
        `ALTER TABLE information_responses ALTER COLUMN request_id SET NOT NULL`,
      )
      .catch(() => undefined);
    await queryRunner.query(
      `DROP TABLE IF EXISTS quotation_line_requirement_responses`,
    );
    await queryRunner.query(
      `DROP TABLE IF EXISTS rfq_line_requirement_sources`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS rfq_line_requirements`);
    await queryRunner.query(
      `DROP TABLE IF EXISTS purchase_requisition_line_requirements`,
    );
  }
}
