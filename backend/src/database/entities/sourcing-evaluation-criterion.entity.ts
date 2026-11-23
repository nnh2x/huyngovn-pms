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
    comment: 'Định danh duy nhất của bản ghi SourcingEvaluationCriterion.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi SourcingEvaluationCriterion.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourcingEventId.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment:
      'Giá trị của trường criterionKey trong bản ghi SourcingEvaluationCriterion.',
    name: 'criterion_key',
    type: 'varchar',
    length: 32,
  })
  criterionKey!: SourcingCriterionKey;

  @Column({
    comment:
      'Giá trị của trường label trong bản ghi SourcingEvaluationCriterion.',
    type: 'varchar',
    length: 128,
  })
  label!: string;

  @Column({
    comment:
      'Giá trị của trường weightPercent trong bản ghi SourcingEvaluationCriterion.',
    name: 'weight_percent',
    type: 'decimal',
    precision: 5,
    scale: 2,
  })
  weightPercent!: string;

  @Column({
    comment:
      'Giá trị của trường sortOrder trong bản ghi SourcingEvaluationCriterion.',
    name: 'sort_order',
    type: 'int',
    default: 0,
  })
  sortOrder!: number;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SourcingEvaluationCriterion.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
