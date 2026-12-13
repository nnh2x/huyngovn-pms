import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type SourcingEventType = 'rfq' | 'rfp';

export type SourcingEventStatus = 'draft' | 'sent' | 'cancelled';

@Entity({ name: 'sourcing_events' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
export class SourcingEvent {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của sự kiện tìm nguồn cung.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của sự kiện tìm nguồn cung.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Số chứng từ nghiệp vụ dùng để tra cứu và đối chiếu.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Loại sự kiện nghiệp vụ đã phát sinh.',
    name: 'event_type',
    type: 'varchar',
    length: 8,
  })
  eventType!: SourcingEventType;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của sự kiện tìm nguồn cung.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: SourcingEventStatus;

  @Column({
    comment: 'Tiêu đề ngắn mô tả nội dung bản ghi.',
    type: 'varchar',
    length: 255,
  })
  title!: string;

  @Column({
    comment:
      'Thời hạn cuối cùng nhà cung cấp được phép gửi hoặc cập nhật báo giá.',
    name: 'response_deadline',
    type: timestampColumnType,
  })
  responseDeadline!: Date;

  @Column({
    comment:
      'Ảnh chụp điều kiện thanh toán Buyer yêu cầu tại thời điểm phát hành RFQ (kèm cấu hình bắt buộc/đàm phán/sai lệch).',
    name: 'payment_terms_snapshot',
    type: 'simple-json',
    nullable: true,
  })
  paymentTermsSnapshot!: Record<string, unknown> | null;

  @Column({
    comment:
      'Ảnh chụp điều kiện giao hàng Buyer yêu cầu tại thời điểm phát hành RFQ (kèm cấu hình bắt buộc/đàm phán/sai lệch).',
    name: 'delivery_terms_snapshot',
    type: 'simple-json',
    nullable: true,
  })
  deliveryTermsSnapshot!: Record<string, unknown> | null;

  @Column({
    comment:
      'Thời gian bắt đầu báo giá: Supplier chỉ được tạo/sửa/nộp báo giá từ thời điểm này đến response_deadline; ngoài khoảng này chỉ được xem. Null = không chặn thời gian bắt đầu.',
    name: 'response_start_at',
    type: timestampColumnType,
    nullable: true,
  })
  responseStartAt!: Date | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác mở các báo giá để đánh giá đối với sự kiện tìm nguồn cung.',
    name: 'quotations_opened_at',
    type: timestampColumnType,
    nullable: true,
  })
  quotationsOpenedAt!: Date | null;

  @Column({
    comment: 'Yêu cầu và điều kiện nhà cung cấp cần đáp ứng.',
    name: 'sourcing_criteria',
    type: 'text',
    nullable: true,
  })
  sourcingCriteria!: string | null;

  @Column({
    comment: 'Mô tả phương pháp và tiêu chí dùng để đánh giá báo giá.',
    name: 'evaluation_criteria',
    type: 'text',
    nullable: true,
  })
  evaluationCriteria!: string | null;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment:
      'Người dùng thực hiện thao tác tạo mới trên sự kiện tìm nguồn cung.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo sự kiện tìm nguồn cung.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật sự kiện tìm nguồn cung gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
