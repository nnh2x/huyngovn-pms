import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { Tenant } from './tenant.entity';

export type TenantSeedRunStatus =
  'pending' | 'running' | 'completed' | 'failed' | 'blocked';

@Entity({ name: 'tenant_seed_runs' })
@Index(['tenantId', 'seedKey', 'seedVersion'], { unique: true })
export class TenantSeedRun {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant;

  @Column({ name: 'seed_key', type: 'varchar', length: 64 })
  seedKey!: string;

  @Column({ name: 'seed_version', type: 'int', default: 1 })
  seedVersion!: number;

  @Column({ type: 'varchar', length: 64 })
  scenario!: string;

  @Column({ type: 'varchar', length: 16, default: 'pending' })
  status!: TenantSeedRunStatus;

  @Column({ name: 'correlation_id', type: 'varchar', length: 64 })
  correlationId!: string;

  @Column({ type: 'simple-json', nullable: true })
  report!: Record<string, unknown> | null;

  @Column({ name: 'started_at', type: timestampColumnType, nullable: true })
  startedAt!: Date | null;

  @Column({ name: 'completed_at', type: timestampColumnType, nullable: true })
  completedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
