import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Renames the master-data-prefixed import tables to the generic
 * background-job tables shared by every job producer module, and adds
 * job_type to discriminate handlers (existing rows are master-data imports).
 */
export class IntroduceGenericBackgroundJobs1731998500000 implements MigrationInterface {
  name = 'IntroduceGenericBackgroundJobs1731998500000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE master_data_import_jobs RENAME TO jobs;
      ALTER TABLE jobs ADD COLUMN job_type varchar(64) NOT NULL DEFAULT 'master_data_import';
      ALTER INDEX idx_master_data_import_jobs_tenant_created RENAME TO idx_jobs_tenant_created;
      ALTER INDEX idx_master_data_import_jobs_active RENAME TO idx_jobs_active;
      ALTER TABLE jobs RENAME CONSTRAINT uq_master_data_import_job_tenant_id TO uq_job_tenant_id;

      ALTER TABLE master_data_import_job_files RENAME TO job_files;
      ALTER TABLE job_files RENAME COLUMN import_job_id TO job_id;
      ALTER INDEX idx_master_data_import_job_files_tenant RENAME TO idx_job_files_tenant;
      ALTER TABLE job_files RENAME CONSTRAINT fk_master_data_import_job_files_tenant_job TO fk_job_files_tenant_job;

      ALTER TABLE master_data_import_job_rows RENAME TO import_job_rows;
      ALTER TABLE import_job_rows RENAME COLUMN import_job_id TO job_id;
      ALTER INDEX idx_master_data_import_job_rows_tenant_job RENAME TO idx_import_job_rows_tenant_job;
      ALTER TABLE import_job_rows RENAME CONSTRAINT fk_master_data_import_job_rows_tenant_job TO fk_import_job_rows_tenant_job;

      ALTER TABLE master_data_import_job_events RENAME TO job_events;
      ALTER TABLE job_events RENAME COLUMN import_job_id TO job_id;
      ALTER INDEX idx_master_data_import_job_events_tenant_job RENAME TO idx_job_events_tenant_job;
      ALTER TABLE job_events RENAME CONSTRAINT fk_master_data_import_job_events_tenant_job TO fk_job_events_tenant_job;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE job_events RENAME CONSTRAINT fk_job_events_tenant_job TO fk_master_data_import_job_events_tenant_job;
      ALTER INDEX idx_job_events_tenant_job RENAME TO idx_master_data_import_job_events_tenant_job;
      ALTER TABLE job_events RENAME COLUMN job_id TO import_job_id;
      ALTER TABLE job_events RENAME TO master_data_import_job_events;

      ALTER TABLE import_job_rows RENAME CONSTRAINT fk_import_job_rows_tenant_job TO fk_master_data_import_job_rows_tenant_job;
      ALTER INDEX idx_import_job_rows_tenant_job RENAME TO idx_master_data_import_job_rows_tenant_job;
      ALTER TABLE import_job_rows RENAME COLUMN job_id TO import_job_id;
      ALTER TABLE import_job_rows RENAME TO master_data_import_job_rows;

      ALTER TABLE job_files RENAME CONSTRAINT fk_job_files_tenant_job TO fk_master_data_import_job_files_tenant_job;
      ALTER INDEX idx_job_files_tenant RENAME TO idx_master_data_import_job_files_tenant;
      ALTER TABLE job_files RENAME COLUMN job_id TO import_job_id;
      ALTER TABLE job_files RENAME TO master_data_import_job_files;

      ALTER TABLE jobs RENAME CONSTRAINT uq_job_tenant_id TO uq_master_data_import_job_tenant_id;
      ALTER INDEX idx_jobs_active RENAME TO idx_master_data_import_jobs_active;
      ALTER INDEX idx_jobs_tenant_created RENAME TO idx_master_data_import_jobs_tenant_created;
      ALTER TABLE jobs DROP COLUMN job_type;
      ALTER TABLE jobs RENAME TO master_data_import_jobs;
    `);
  }
}
