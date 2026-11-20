import { MigrationInterface, QueryRunner } from 'typeorm';

export class SourcingEvaluationScoring1731993200000 implements MigrationInterface {
  name = 'SourcingEvaluationScoring1731993200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "sourcing_evaluation_criteria" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "sourcing_event_id" uuid NOT NULL,
        "criterion_key" character varying(32) NOT NULL,
        "label" character varying(128) NOT NULL,
        "weight_percent" numeric(5,2) NOT NULL,
        "sort_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_sourcing_evaluation_criteria" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_sourcing_criterion_key" CHECK (
          criterion_key IN (
            'price', 'technical_compliance', 'lead_time', 'reliability', 'technical_rfp'
          )
        ),
        CONSTRAINT "FK_sourcing_evaluation_criteria_event" FOREIGN KEY ("sourcing_event_id")
          REFERENCES "sourcing_events"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_sourcing_evaluation_criteria_unique"
        ON "sourcing_evaluation_criteria" ("sourcing_event_id", "criterion_key")
    `);

    await queryRunner.query(`
      CREATE TABLE "supplier_quotation_evaluation_scores" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "supplier_quotation_id" uuid NOT NULL,
        "criterion_id" uuid NOT NULL,
        "score" numeric(5,2) NOT NULL,
        "is_compliant" boolean,
        "evaluated_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_quotation_evaluation_scores" PRIMARY KEY ("id"),
        CONSTRAINT "FK_supplier_quotation_eval_scores_quote" FOREIGN KEY ("supplier_quotation_id")
          REFERENCES "supplier_quotations"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_supplier_quotation_eval_scores_criterion" FOREIGN KEY ("criterion_id")
          REFERENCES "sourcing_evaluation_criteria"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_supplier_quotation_eval_scores_unique"
        ON "supplier_quotation_evaluation_scores" ("supplier_quotation_id", "criterion_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS "supplier_quotation_evaluation_scores"`,
    );
    await queryRunner.query(
      `DROP TABLE IF EXISTS "sourcing_evaluation_criteria"`,
    );
  }
}
