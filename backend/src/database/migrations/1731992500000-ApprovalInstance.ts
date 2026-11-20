import { MigrationInterface, QueryRunner } from 'typeorm';

export class ApprovalInstance1731992500000 implements MigrationInterface {
  name = 'ApprovalInstance1731992500000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "approval_instances" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "document_type" character varying(32) NOT NULL,
        "document_id" uuid NOT NULL,
        "workflow_definition_id" uuid NOT NULL,
        "workflow_definition_version" integer NOT NULL,
        "workflow_name" character varying(128) NOT NULL,
        "status" character varying(24) NOT NULL DEFAULT 'in_progress',
        "current_step_index" integer NOT NULL,
        "amount" numeric(18,2) NOT NULL,
        "org_unit_id" uuid,
        "cost_center_id" uuid,
        "idempotency_key" character varying(128) NOT NULL,
        "requested_by_user_id" uuid NOT NULL,
        "completed_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_approval_instances" PRIMARY KEY ("id"),
        CONSTRAINT "FK_approval_instance_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_approval_instance_workflow" FOREIGN KEY ("workflow_definition_id")
          REFERENCES "approval_workflow_definitions"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_approval_instance_requester" FOREIGN KEY ("requested_by_user_id")
          REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_approval_instance_status" CHECK (
          status IN ('in_progress', 'approved', 'rejected', 'cancelled')
        ),
        CONSTRAINT "CHK_approval_instance_document_type" CHECK (
          document_type IN (
            'purchase_requisition',
            'purchase_order',
            'budget_adjustment',
            'cancellation'
          )
        )
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_approval_instance_idempotency"
      ON "approval_instances" ("tenant_id", "idempotency_key")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_approval_instance_document"
      ON "approval_instances" ("tenant_id", "document_type", "document_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "approval_instance_tasks" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "instance_id" uuid NOT NULL,
        "step_index" integer NOT NULL,
        "approver_role" character varying(64) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'waiting',
        "comment" text,
        "decided_by_user_id" uuid,
        "decided_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_approval_instance_tasks" PRIMARY KEY ("id"),
        CONSTRAINT "FK_approval_task_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_approval_task_instance" FOREIGN KEY ("instance_id")
          REFERENCES "approval_instances"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_approval_task_decider" FOREIGN KEY ("decided_by_user_id")
          REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "CHK_approval_task_status" CHECK (
          status IN ('waiting', 'pending', 'approved', 'rejected', 'skipped')
        ),
        CONSTRAINT "CHK_approval_task_step_index" CHECK (step_index >= 1)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_approval_task_step_role"
      ON "approval_instance_tasks" ("instance_id", "step_index", "approver_role")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_approval_task_inbox"
      ON "approval_instance_tasks" ("tenant_id", "approver_role", "status")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "approval_instance_tasks"`);
    await queryRunner.query(`DROP TABLE "approval_instances"`);
  }
}
