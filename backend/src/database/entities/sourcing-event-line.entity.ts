import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'sourcing_event_lines' })
@Index(['sourcingEventId', 'purchaseRequisitionLineId'], { unique: true })
export class SourcingEventLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của sourcing event line.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu sourcing event line.',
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
    comment: 'Định danh purchase requisition liên quan.',
    name: 'purchase_requisition_id',
    type: 'uuid',
  })
  purchaseRequisitionId!: string;

  @Column({
    comment: 'Định danh purchase requisition line liên quan.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment: 'Giá trị amount của sourcing event line.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo sourcing event line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
