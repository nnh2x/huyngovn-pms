import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Removes the shipping-configuration cluster from delivery_terms
 * (shipping method, freight responsibility, shipping cost type,
 * insurance, partial/early delivery, inspection, packaging,
 * instructions, additional terms). Shipping fees are declared by the
 * supplier per quotation line, so these master-data fields are not
 * needed; historical JSON snapshots on RFQ/PO rows keep their content.
 */
export class DropDeliveryTermShippingFields1731999600000 implements MigrationInterface {
  name = 'DropDeliveryTermShippingFields1731999600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE delivery_terms DROP COLUMN IF EXISTS additional_terms;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms DROP COLUMN IF EXISTS delivery_instructions;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms DROP COLUMN IF EXISTS inspection_required;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms DROP COLUMN IF EXISTS packaging_requirements;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms DROP COLUMN IF EXISTS shipping_insurance_required;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms DROP COLUMN IF EXISTS allow_early_delivery;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms DROP COLUMN IF EXISTS allow_partial_delivery;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms DROP COLUMN IF EXISTS shipping_cost_type;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms DROP COLUMN IF EXISTS freight_responsibility;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms DROP COLUMN IF EXISTS shipping_method_id;`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE delivery_terms ADD COLUMN IF NOT EXISTS shipping_method_id uuid;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms ADD COLUMN IF NOT EXISTS freight_responsibility varchar(16) NOT NULL DEFAULT 'supplier';`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms ADD COLUMN IF NOT EXISTS shipping_cost_type varchar(32) NOT NULL DEFAULT 'separate_charge';`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms ADD COLUMN IF NOT EXISTS allow_partial_delivery boolean NOT NULL DEFAULT false;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms ADD COLUMN IF NOT EXISTS allow_early_delivery boolean NOT NULL DEFAULT false;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms ADD COLUMN IF NOT EXISTS shipping_insurance_required boolean NOT NULL DEFAULT false;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms ADD COLUMN IF NOT EXISTS packaging_requirements text;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms ADD COLUMN IF NOT EXISTS inspection_required boolean NOT NULL DEFAULT false;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms ADD COLUMN IF NOT EXISTS delivery_instructions text;`,
    );
    await queryRunner.query(
      `ALTER TABLE delivery_terms ADD COLUMN IF NOT EXISTS additional_terms text;`,
    );
  }
}
