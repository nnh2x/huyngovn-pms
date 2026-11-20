import { MigrationInterface, QueryRunner } from 'typeorm';

export class PrDetailsAndApproval1731992700000 implements MigrationInterface {
  name = 'PrDetailsAndApproval1731992700000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "purchase_requisitions"
      ADD COLUMN IF NOT EXISTS "title" character varying(255),
      ADD COLUMN IF NOT EXISTS "org_unit_id" uuid,
      ADD COLUMN IF NOT EXISTS "needed_by_date" date,
      ADD COLUMN IF NOT EXISTS "notes" text,
      ADD COLUMN IF NOT EXISTS "approval_instance_id" uuid,
      ADD COLUMN IF NOT EXISTS "approval_status" character varying(24)
        NOT NULL DEFAULT 'none',
      ADD COLUMN IF NOT EXISTS "revision_number" integer NOT NULL DEFAULT 1
    `);

    await queryRunner.query(`
      ALTER TABLE "purchase_requisitions"
      DROP CONSTRAINT IF EXISTS "CHK_pr_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_requisitions"
      ADD CONSTRAINT "CHK_pr_status" CHECK (
        status IN (
          'draft',
          'submitted',
          'pending_approval',
          'approved',
          'returned',
          'closed',
          'cancelled',
          'recalled',
          'rejected'
        )
      )
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_requisitions"
      ADD CONSTRAINT "CHK_pr_approval_status" CHECK (
        approval_status IN ('none', 'pending', 'approved', 'rejected', 'returned')
      )
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_requisitions"
      ADD CONSTRAINT "FK_pr_org_unit" FOREIGN KEY ("org_unit_id")
        REFERENCES "org_units"("id") ON DELETE SET NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_requisitions"
      ADD CONSTRAINT "FK_pr_approval_instance" FOREIGN KEY ("approval_instance_id")
        REFERENCES "approval_instances"("id") ON DELETE SET NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "purchase_requisition_lines"
      ADD COLUMN IF NOT EXISTS "item_master_id" uuid,
      ADD COLUMN IF NOT EXISTS "quantity" numeric(18,4),
      ADD COLUMN IF NOT EXISTS "unit_price" numeric(18,2),
      ADD COLUMN IF NOT EXISTS "needed_by_date" date,
      ADD COLUMN IF NOT EXISTS "ordered_amount" numeric(18,2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS "committed_amount" numeric(18,2) NOT NULL DEFAULT 0
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_requisition_lines"
      ADD CONSTRAINT "FK_pr_line_item" FOREIGN KEY ("item_master_id")
        REFERENCES "item_masters"("id") ON DELETE SET NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "purchase_requisition_attachments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_requisition_id" uuid NOT NULL,
        "stored_document_id" uuid NOT NULL,
        "label" character varying(128),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_pr_attachments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_pr_attachment_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_pr_attachment_pr" FOREIGN KEY ("purchase_requisition_id")
          REFERENCES "purchase_requisitions"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_pr_attachment_doc" FOREIGN KEY ("stored_document_id")
          REFERENCES "stored_documents"("id") ON DELETE RESTRICT,
        CONSTRAINT "UQ_pr_attachment_doc" UNIQUE ("purchase_requisition_id", "stored_document_id")
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS "purchase_requisition_attachments"`,
    );
    await queryRunner.query(`
      ALTER TABLE "purchase_requisition_lines"
      DROP COLUMN IF EXISTS "committed_amount",
      DROP COLUMN IF EXISTS "ordered_amount",
      DROP COLUMN IF EXISTS "needed_by_date",
      DROP COLUMN IF EXISTS "unit_price",
      DROP COLUMN IF EXISTS "quantity",
      DROP COLUMN IF EXISTS "item_master_id"
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_requisitions"
      DROP CONSTRAINT IF EXISTS "FK_pr_approval_instance",
      DROP CONSTRAINT IF EXISTS "FK_pr_org_unit",
      DROP CONSTRAINT IF EXISTS "CHK_pr_approval_status",
      DROP CONSTRAINT IF EXISTS "CHK_pr_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_requisitions"
      DROP COLUMN IF EXISTS "revision_number",
      DROP COLUMN IF EXISTS "approval_status",
      DROP COLUMN IF EXISTS "approval_instance_id",
      DROP COLUMN IF EXISTS "notes",
      DROP COLUMN IF EXISTS "needed_by_date",
      DROP COLUMN IF EXISTS "org_unit_id",
      DROP COLUMN IF EXISTS "title"
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_requisitions"
      ADD CONSTRAINT "CHK_pr_status" CHECK (
        status IN ('draft', 'submitted', 'cancelled', 'recalled', 'rejected')
      )
    `);
  }
}
