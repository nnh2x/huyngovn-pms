import { MigrationInterface, QueryRunner } from 'typeorm';

export class InAppNotification1731994400000 implements MigrationInterface {
  name = 'InAppNotification1731994400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "in_app_notifications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "recipient_user_id" uuid,
        "event_type" character varying(64) NOT NULL,
        "title" character varying(255) NOT NULL,
        "body" text NOT NULL,
        "payload" jsonb,
        "source_outbox_id" uuid,
        "read_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_in_app_notifications" PRIMARY KEY ("id"),
        CONSTRAINT "FK_in_app_notification_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_in_app_notification_user" FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_in_app_notifications_outbox"
      ON "in_app_notifications" ("source_outbox_id")
      WHERE "source_outbox_id" IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_in_app_notifications_tenant_created"
      ON "in_app_notifications" ("tenant_id", "created_at" DESC)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "in_app_notifications"`);
  }
}
