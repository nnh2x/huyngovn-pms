import { MigrationInterface, QueryRunner } from 'typeorm';

export class ApprovalInstanceActions1731992600000 implements MigrationInterface {
  name = 'ApprovalInstanceActions1731992600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "approval_instances"
      DROP CONSTRAINT IF EXISTS "CHK_approval_instance_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "approval_instances"
      ADD CONSTRAINT "CHK_approval_instance_status" CHECK (
        status IN (
          'in_progress',
          'approved',
          'rejected',
          'cancelled',
          'returned'
        )
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "approval_instance_tasks"
      ADD COLUMN IF NOT EXISTS "delegated_to_role" character varying(64)
    `);

    await queryRunner.query(`
      CREATE TABLE "approval_instance_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "instance_id" uuid NOT NULL,
        "task_id" uuid,
        "action_type" character varying(16) NOT NULL,
        "actor_user_id" uuid NOT NULL,
        "comment" text,
        "idempotency_key" character varying(128) NOT NULL,
        "metadata" text,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_approval_instance_events" PRIMARY KEY ("id"),
        CONSTRAINT "FK_approval_event_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_approval_event_instance" FOREIGN KEY ("instance_id")
          REFERENCES "approval_instances"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_approval_event_task" FOREIGN KEY ("task_id")
          REFERENCES "approval_instance_tasks"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_approval_event_actor" FOREIGN KEY ("actor_user_id")
          REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_approval_event_action" CHECK (
          action_type IN ('approve', 'reject', 'return', 'recall', 'delegate')
        )
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_approval_event_idempotency"
      ON "approval_instance_events" ("tenant_id", "idempotency_key")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_approval_event_instance"
      ON "approval_instance_events" ("instance_id", "created_at")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "approval_instance_events"`);
    await queryRunner.query(`
      ALTER TABLE "approval_instance_tasks"
      DROP COLUMN IF EXISTS "delegated_to_role"
    `);
    await queryRunner.query(`
      ALTER TABLE "approval_instances"
      DROP CONSTRAINT IF EXISTS "CHK_approval_instance_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "approval_instances"
      ADD CONSTRAINT "CHK_approval_instance_status" CHECK (
        status IN ('in_progress', 'approved', 'rejected', 'cancelled')
      )
    `);
  }
}
