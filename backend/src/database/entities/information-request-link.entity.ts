import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'information_request_links' })
@Index(['requestId', 'linkedEntityType', 'linkedId'], { unique: true })
export class InformationRequestLink {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi.',
  })
  id!: string;
  @Index()
  @Column({
    comment: 'Tenant sở hữu bản ghi (phân vùng dữ liệu).',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;
  @Index()
  @Column({
    comment: 'Yêu cầu nguồn của liên kết chuyển đổi.',
    name: 'request_id',
    type: 'uuid',
  })
  requestId!: string;
  @Column({
    comment:
      'Loại chứng từ đích: purchase_requisition, rfq, demand_planning, supplier_qualification…',
    name: 'linked_entity_type',
    type: 'varchar',
    length: 64,
  })
  linkedEntityType!: string;
  @Column({
    comment:
      'Định danh chứng từ đích hoặc marker chuyển đổi (duy nhất cùng request để chống trùng).',
    name: 'linked_id',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  linkedId!: string | null;
  @Column({
    comment: 'Dữ liệu mở rộng dạng JSON của bản ghi.',
    type: 'simple-json',
    nullable: true,
  })
  metadata!: Record<string, unknown> | null;
  @Column({
    comment: 'Người tạo liên kết chuyển đổi.',
    name: 'created_by',
    type: 'uuid',
  })
  createdBy!: string;
  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
