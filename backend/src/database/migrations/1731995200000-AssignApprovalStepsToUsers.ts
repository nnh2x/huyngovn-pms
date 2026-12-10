import { MigrationInterface, QueryRunner } from 'typeorm';

export class AssignApprovalStepsToUsers1731995200000 implements MigrationInterface {
  name = 'AssignApprovalStepsToUsers1731995200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "approval_workflow_steps"
        ADD COLUMN "approver_user_id" uuid,
        ADD CONSTRAINT "FK_approval_workflow_step_approver"
          FOREIGN KEY ("approver_user_id") REFERENCES "users"("id") ON DELETE RESTRICT
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "approval_workflow_steps"."approver_user_id" IS
        'Người dùng được chỉ định duyệt bước này; null nghĩa là duyệt theo vai trò.'
    `);
    await queryRunner.query(`
      ALTER TABLE "approval_instance_tasks"
        ADD COLUMN "approver_user_id" uuid,
        ADD CONSTRAINT "FK_approval_instance_task_approver"
          FOREIGN KEY ("approver_user_id") REFERENCES "users"("id") ON DELETE RESTRICT
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "approval_instance_tasks"."approver_user_id" IS
        'Người dùng được giao nhiệm vụ duyệt cụ thể; null nghĩa là duyệt theo vai trò.'
    `);
    await queryRunner.query(`DROP INDEX "IDX_approval_task_step_role"`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_approval_task_step_role"
        ON "approval_instance_tasks" ("instance_id", "step_index", "approver_role")
        WHERE "approver_user_id" IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_approval_task_step_user"
        ON "approval_instance_tasks" ("instance_id", "step_index", "approver_user_id")
        WHERE "approver_user_id" IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_approval_task_user_inbox"
        ON "approval_instance_tasks" ("tenant_id", "approver_user_id", "status")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_approval_task_user_inbox"`);
    await queryRunner.query(`DROP INDEX "IDX_approval_task_step_user"`);
    await queryRunner.query(`DROP INDEX "IDX_approval_task_step_role"`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_approval_task_step_role"
        ON "approval_instance_tasks" ("instance_id", "step_index", "approver_role")
    `);
    await queryRunner.query(`
      ALTER TABLE "approval_instance_tasks"
        DROP CONSTRAINT "FK_approval_instance_task_approver",
        DROP COLUMN "approver_user_id"
    `);
    await queryRunner.query(`
      ALTER TABLE "approval_workflow_steps"
        DROP CONSTRAINT "FK_approval_workflow_step_approver",
        DROP COLUMN "approver_user_id"
    `);
  }
}
