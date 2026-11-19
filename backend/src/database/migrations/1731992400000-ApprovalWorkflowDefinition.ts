import { MigrationInterface, QueryRunner } from 'typeorm';

export class ApprovalWorkflowDefinition1731992400000 implements MigrationInterface {
  name = 'ApprovalWorkflowDefinition1731992400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "approval_workflow_definitions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "document_type" character varying(32) NOT NULL,
        "name" character varying(128) NOT NULL,
        "version" integer NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'draft',
        "org_unit_id" uuid,
        "cost_center_id" uuid,
        "min_amount" numeric(18,2),
        "max_amount" numeric(18,2),
        "predecessor_definition_id" uuid,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_approval_workflow_definitions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_awf_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_awf_org_unit" FOREIGN KEY ("org_unit_id")
          REFERENCES "org_units"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_awf_cost_center" FOREIGN KEY ("cost_center_id")
          REFERENCES "cost_centers"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_awf_predecessor" FOREIGN KEY ("predecessor_definition_id")
          REFERENCES "approval_workflow_definitions"("id") ON DELETE SET NULL,
        CONSTRAINT "CHK_awf_status" CHECK (status IN ('draft', 'active', 'retired')),
        CONSTRAINT "CHK_awf_document_type" CHECK (
          document_type IN (
            'purchase_requisition',
            'purchase_order',
            'budget_adjustment',
            'cancellation'
          )
        ),
        CONSTRAINT "CHK_awf_amount_bounds" CHECK (
          min_amount IS NULL
          OR max_amount IS NULL
          OR min_amount <= max_amount
        )
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_awf_tenant_name_version"
      ON "approval_workflow_definitions" ("tenant_id", "document_type", "name", "version")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_awf_tenant_lookup"
      ON "approval_workflow_definitions" ("tenant_id", "document_type", "status")
    `);

    await queryRunner.query(`
      CREATE TABLE "approval_workflow_steps" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "definition_id" uuid NOT NULL,
        "step_index" integer NOT NULL,
        "approver_role" character varying(64) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_approval_workflow_steps" PRIMARY KEY ("id"),
        CONSTRAINT "FK_aws_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_aws_definition" FOREIGN KEY ("definition_id")
          REFERENCES "approval_workflow_definitions"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_aws_step_index" CHECK (step_index >= 1)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_aws_definition_step"
      ON "approval_workflow_steps" ("definition_id", "step_index")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "approval_workflow_steps"`);
    await queryRunner.query(`DROP TABLE "approval_workflow_definitions"`);
  }
}
