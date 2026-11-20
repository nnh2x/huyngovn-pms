import { MigrationInterface, QueryRunner } from 'typeorm';

export class PaymentRequest1731994200000 implements MigrationInterface {
  name = 'PaymentRequest1731994200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "payment_requests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "supplier_tenant_id" uuid NOT NULL,
        "supplier_invoice_id" uuid NOT NULL,
        "document_number" character varying(32) NOT NULL,
        "payment_amount" numeric(18,2) NOT NULL,
        "currency" character varying(3) NOT NULL DEFAULT 'VND',
        "status" character varying(16) NOT NULL DEFAULT 'draft',
        "payment_reference" character varying(128),
        "create_idempotency_key" character varying(128) NOT NULL,
        "post_idempotency_key" character varying(128),
        "posted_at" TIMESTAMP,
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_payment_requests" PRIMARY KEY ("id"),
        CONSTRAINT "FK_payment_requests_invoice" FOREIGN KEY ("supplier_invoice_id")
          REFERENCES "supplier_invoices"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_payment_requests_doc_num"
        ON "payment_requests" ("tenant_id", "document_number")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_payment_requests_create_idem"
        ON "payment_requests" ("tenant_id", "create_idempotency_key")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_payment_requests_post_idem"
        ON "payment_requests" ("tenant_id", "post_idempotency_key")
        WHERE "post_idempotency_key" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "payment_requests"`);
  }
}
