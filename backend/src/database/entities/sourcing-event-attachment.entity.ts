import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'sourcing_event_attachments' })
@Index(['sourcingEventId', 'storedDocumentId'], { unique: true })
export class SourcingEventAttachment {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của tệp đính kèm sự kiện tìm nguồn cung.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của tệp đính kèm sự kiện tìm nguồn cung.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh sự kiện tìm nguồn cung của tệp đính kèm sự kiện tìm nguồn cung.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment:
      'Định danh tệp được lưu trữ của tệp đính kèm sự kiện tìm nguồn cung.',
    name: 'stored_document_id',
    type: 'uuid',
  })
  storedDocumentId!: string;

  @Column({
    comment: 'Nhãn hiển thị giúp người dùng nhận biết nội dung.',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  label!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo tệp đính kèm sự kiện tìm nguồn cung.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
