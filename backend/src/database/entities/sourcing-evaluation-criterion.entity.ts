import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export const SOURCING_CRITERION_KEYS = [
  'price',
  'technical_compliance',
  'lead_time',
  'reliability',
  'technical_rfp',
] as const;

export type SourcingCriterionKey = (typeof SOURCING_CRITERION_KEYS)[number];

@Entity({ name: 'sourcing_evaluation_criteria' })
@Index(['sourcingEventId', 'criterionKey'], { unique: true })
export class SourcingEvaluationCriterion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'sourcing_event_id', type: 'uuid' })
  sourcingEventId!: string;

  @Column({ name: 'criterion_key', type: 'varchar', length: 32 })
  criterionKey!: SourcingCriterionKey;

  @Column({ type: 'varchar', length: 128 })
  label!: string;

  @Column({ name: 'weight_percent', type: 'decimal', precision: 5, scale: 2 })
  weightPercent!: string;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
