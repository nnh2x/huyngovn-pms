import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'information_request_items' })
@Index(['requestId', 'itemId'])
export class InformationRequestItem {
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
    comment: 'Yêu cầu liên kết hàng hóa.',
    name: 'request_id',
    type: 'uuid',
  })
  requestId!: string;
  @Column({
    comment: 'Hàng hóa trong master data được liên kết (null nếu mô tả tự do).',
    name: 'item_id',
    type: 'uuid',
    nullable: true,
  })
  itemId!: string | null;
  @Column({
    comment: 'Nhà cung cấp liên kết (nếu có).',
    name: 'supplier_id',
    type: 'uuid',
    nullable: true,
  })
  supplierId!: string | null;
  @Column({
    comment:
      'Ảnh chụp (snapshot) thông tin liên quan tại thời điểm phát hành để truy vết.',
    type: 'simple-json',
  })
  snapshot!: Record<string, unknown>;
  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
