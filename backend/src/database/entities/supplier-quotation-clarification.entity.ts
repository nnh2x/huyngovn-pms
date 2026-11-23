import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type QuotationClarificationAuthorRole = 'buyer' | 'supplier';

@Entity({ name: 'supplier_quotation_clarifications' })
@Index(['supplierQuotationId', 'createdAt'])
export class SupplierQuotationClarification {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của trao đổi làm rõ báo giá.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant của bên mua của trao đổi làm rõ báo giá.',
    name: 'buyer_tenant_id',
    type: 'uuid',
  })
  buyerTenantId!: string;

  @Column({
    comment: 'Định danh báo giá nhà cung cấp của trao đổi làm rõ báo giá.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment: 'Vai trò của người gửi nội dung làm rõ báo giá.',
    name: 'author_role',
    type: 'varchar',
    length: 16,
  })
  authorRole!: QuotationClarificationAuthorRole;

  @Column({
    comment: 'Định danh người gửi nội dung của trao đổi làm rõ báo giá.',
    name: 'author_user_id',
    type: 'uuid',
  })
  authorUserId!: string;

  @Column({
    comment: 'Nội dung mô tả chi tiết của sự kiện hoặc phản hồi.',
    type: 'text',
  })
  message!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo trao đổi làm rõ báo giá.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
