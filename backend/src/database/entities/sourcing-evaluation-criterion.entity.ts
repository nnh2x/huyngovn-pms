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
    comment: 'Định danh duy nhất của tiêu chí đánh giá sự kiện tìm nguồn cung.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của tiêu chí đánh giá sự kiện tìm nguồn cung.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh sự kiện tìm nguồn cung của tiêu chí đánh giá sự kiện tìm nguồn cung.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment: 'Khóa ổn định dùng để nhận diện tiêu chí đánh giá.',
    name: 'criterion_key',
    type: 'varchar',
    length: 32,
  })
  criterionKey!: SourcingCriterionKey;

  @Column({
    comment: 'Nhãn hiển thị giúp người dùng nhận biết nội dung.',
    type: 'varchar',
    length: 128,
  })
  label!: string;

  @Column({
    comment: 'Tỷ trọng phần trăm của tiêu chí trong tổng điểm đánh giá.',
    name: 'weight_percent',
    type: 'decimal',
    precision: 5,
    scale: 2,
  })
  weightPercent!: string;

  @Column({
    comment: 'Thứ tự hiển thị và đánh giá của tiêu chí.',
    name: 'sort_order',
    type: 'int',
    default: 0,
  })
  sortOrder!: number;

  @CreateDateColumn({
    comment: 'Thời điểm tạo tiêu chí đánh giá sự kiện tìm nguồn cung.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
