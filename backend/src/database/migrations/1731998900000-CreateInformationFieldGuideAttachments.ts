import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Normalizes per-question guide files out of the schema JSON into a
 * relational table (one row per file) so guide files are queryable and
 * reusable beyond rendering. File bytes stay on S3; `storage_key` is the
 * reference. Backfills from existing template version schemas; the JSON
 * in schema/config remains as the rendering source of truth and as a
 * download fallback for rows predating this migration.
 */
export class CreateInformationFieldGuideAttachments1731998900000 implements MigrationInterface {
  name = 'CreateInformationFieldGuideAttachments1731998900000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS information_field_guide_attachments (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        version_id uuid NOT NULL,
        field_key varchar(64) NOT NULL,
        storage_key varchar(512) NOT NULL,
        original_name varchar(255) NOT NULL,
        mime_type varchar(128),
        size_bytes integer,
        sort_order integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT PK_information_field_guide_attachments PRIMARY KEY (id),
        CONSTRAINT UQ_info_guide_version_field_key UNIQUE (version_id, field_key, storage_key),
        CONSTRAINT FK_info_guide_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT FK_info_guide_version FOREIGN KEY (version_id) REFERENCES information_template_versions(id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS IDX_info_guide_tenant_version
      ON information_field_guide_attachments (tenant_id, version_id, field_key, sort_order)
    `);
    const comments: Array<[string, string]> = [
      ['id', 'Định danh duy nhất của bản ghi.'],
      ['tenant_id', 'Tenant sở hữu bản ghi (phân vùng dữ liệu).'],
      ['version_id', 'Phiên bản biểu mẫu chứa trường có file hướng dẫn này.'],
      ['field_key', 'Khóa của trường câu hỏi mà file hướng dẫn thuộc về.'],
      [
        'storage_key',
        'Khóa lưu trữ trên S3 của tệp hướng dẫn (không chứa nội dung file).',
      ],
      ['original_name', 'Tên tệp gốc do người tải lên.'],
      ['mime_type', 'Định dạng nội dung (MIME type) của tệp hướng dẫn.'],
      ['size_bytes', 'Kích thước tệp tính bằng byte tại thời điểm tải lên.'],
      [
        'sort_order',
        'Thứ tự file hướng dẫn trong trường (0-based, dùng để tải theo index).',
      ],
      ['created_at', 'Thời điểm tạo bản ghi.'],
    ];
    for (const [column, comment] of comments) {
      await queryRunner.query(
        `COMMENT ON COLUMN "information_field_guide_attachments"."${column}" IS '${comment.replaceAll("'", "''")}'`,
      );
    }
    // Backfill from existing template version schemas (guideAttachments in field config JSON).
    await queryRunner.query(`
      INSERT INTO information_field_guide_attachments
        (tenant_id, version_id, field_key, storage_key, original_name, mime_type, size_bytes, sort_order)
      SELECT
        v.tenant_id,
        v.id,
        f->>'key',
        ga.item->>'storageKey',
        ga.item->>'originalName',
        ga.item->>'mimeType',
        NULLIF(ga.item->>'sizeBytes', '')::integer,
        (ord - 1)::integer
      FROM information_template_versions v
      CROSS JOIN LATERAL jsonb_array_elements(COALESCE(v.schema->'sections', '[]'::jsonb)) s
      CROSS JOIN LATERAL jsonb_array_elements(COALESCE(s->'fields', '[]'::jsonb)) f
      CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(f->'guideAttachments') = 'array' THEN f->'guideAttachments' ELSE '[]'::jsonb END
      ) WITH ORDINALITY AS ga(item, ord)
      WHERE jsonb_typeof(f->'guideAttachments') = 'array'
        AND ga.item->>'storageKey' IS NOT NULL
        AND ga.item->>'storageKey' <> ''
      ON CONFLICT (version_id, field_key, storage_key) DO NOTHING
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS information_field_guide_attachments`,
    );
  }
}
