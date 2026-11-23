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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của sourcing evaluation criterion.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu sourcing evaluation criterion.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh sourcing event liên quan.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment: 'Giá trị criterion key của sourcing evaluation criterion.',
    name: 'criterion_key',
    type: 'varchar',
    length: 32,
  })
  criterionKey!: SourcingCriterionKey;

  @Column({
    comment: 'Giá trị label của sourcing evaluation criterion.',
    type: 'varchar',
    length: 128,
  })
  label!: string;

  @Column({
    comment: 'Giá trị weight percent của sourcing evaluation criterion.',
    name: 'weight_percent',
    type: 'decimal',
    precision: 5,
    scale: 2,
  })
  weightPercent!: string;

  @Column({
    comment: 'Giá trị sort order của sourcing evaluation criterion.',
    name: 'sort_order',
    type: 'int',
    default: 0,
  })
  sortOrder!: number;

  @CreateDateColumn({
    comment: 'Thời điểm tạo sourcing evaluation criterion.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
