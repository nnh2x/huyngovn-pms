import { MigrationInterface, QueryRunner } from 'typeorm';

export class CommonServices1731990200000 implements MigrationInterface {
  name = 'CommonServices1731990200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "audit_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid,
        "actor_user_id" uuid,
        "action" character varying(64) NOT NULL,
        "resource_type" character varying(64) NOT NULL,
        "resource_id" character varying(64),
        "metadata" jsonb,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_audit_events" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_audit_events_tenant" ON "audit_events" ("tenant_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "number_sequences" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid,
        "sequence_key" character varying(64) NOT NULL,
        "last_value" integer NOT NULL DEFAULT 0,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_number_sequences" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_number_sequences_tenant_key" ON "number_sequences" ("tenant_id", "sequence_key")`,
    );

    await queryRunner.query(`
      CREATE TABLE "outbox_messages" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "idempotency_key" character varying(128) NOT NULL,
        "event_type" character varying(64) NOT NULL,
        "payload" jsonb NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'pending',
        "attempts" integer NOT NULL DEFAULT 0,
        "last_error" text,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_outbox_messages" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_outbox_status" CHECK (status IN ('pending', 'sent', 'failed'))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_outbox_idempotency" ON "outbox_messages" ("idempotency_key")`,
    );

    await queryRunner.query(`
      CREATE TABLE "stored_documents" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "uploaded_by_user_id" uuid NOT NULL,
        "original_name" character varying(255) NOT NULL,
        "mime_type" character varying(128) NOT NULL,
        "size_bytes" integer NOT NULL,
        "storage_key" character varying(512) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_stored_documents" PRIMARY KEY ("id"),
        CONSTRAINT "FK_stored_documents_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_stored_documents_user" FOREIGN KEY ("uploaded_by_user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_stored_documents_tenant" ON "stored_documents" ("tenant_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "stored_documents"`);
    await queryRunner.query(`DROP TABLE "outbox_messages"`);
    await queryRunner.query(`DROP TABLE "number_sequences"`);
    await queryRunner.query(`DROP TABLE "audit_events"`);
  }
}
