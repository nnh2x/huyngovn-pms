import { MigrationInterface, QueryRunner } from 'typeorm';

export class ScopeMasterDataImportRowsToTenant1731998400000 implements MigrationInterface {
  name = 'ScopeMasterDataImportRowsToTenant1731998400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE master_data_import_jobs ADD CONSTRAINT uq_master_data_import_job_tenant_id UNIQUE (tenant_id,id)',
    );
    for (const table of [
      'master_data_import_job_files',
      'master_data_import_job_rows',
      'master_data_import_job_events',
    ]) {
      await queryRunner.query(
        `ALTER TABLE ${table} DROP CONSTRAINT ${table}_import_job_id_fkey`,
      );
      await queryRunner.query(
        `ALTER TABLE ${table} ADD CONSTRAINT fk_${table}_tenant_job
         FOREIGN KEY (tenant_id,import_job_id) REFERENCES master_data_import_jobs (tenant_id,id) ON DELETE CASCADE`,
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'master_data_import_job_files',
      'master_data_import_job_rows',
      'master_data_import_job_events',
    ]) {
      await queryRunner.query(
        `ALTER TABLE ${table} DROP CONSTRAINT fk_${table}_tenant_job`,
      );
      await queryRunner.query(
        `ALTER TABLE ${table} ADD CONSTRAINT ${table}_import_job_id_fkey
         FOREIGN KEY (import_job_id) REFERENCES master_data_import_jobs(id) ON DELETE CASCADE`,
      );
    }
    await queryRunner.query(
      'ALTER TABLE master_data_import_jobs DROP CONSTRAINT uq_master_data_import_job_tenant_id',
    );
  }
}
