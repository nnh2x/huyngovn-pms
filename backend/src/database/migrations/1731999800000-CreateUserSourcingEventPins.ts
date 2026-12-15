import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUserSourcingEventPins1731999800000 implements MigrationInterface {
  name = 'CreateUserSourcingEventPins1731999800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "user_sourcing_event_pins" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "sourcing_event_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_sourcing_event_pins" PRIMARY KEY ("id"),
        CONSTRAINT "FK_user_sourcing_event_pin_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_user_sourcing_event_pin_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_user_sourcing_event_pin_event" FOREIGN KEY ("sourcing_event_id") REFERENCES "sourcing_events"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_user_sourcing_event_pins_user_event"
      ON "user_sourcing_event_pins" ("user_id", "sourcing_event_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_user_sourcing_event_pins_tenant_user"
      ON "user_sourcing_event_pins" ("tenant_id", "user_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "user_sourcing_event_pins"`);
  }
}
