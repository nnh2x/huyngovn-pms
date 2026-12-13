import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type InformationAssignmentStatus =
  | 'pending'
  | 'draft'
  | 'submitted'
  | 'revision_required'
  | 'accepted'
  | 'rejected'
  | 'cancelled';
export type InformationTargetKind =
  'user' | 'supplier' | 'department' | 'team' | 'org_unit';

/** Assignment snapshot created at publish time (see information_request_targets). */
@Entity({ name: 'information_request_targets' })
@Index(['requestId', 'scopeKey'], { unique: true })
export class InformationRequestTarget {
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
    comment: 'Yêu cầu chứa assignment này.',
    name: 'request_id',
    type: 'uuid',
  })
  requestId!: string;
  @Column({
    comment:
      'Loại đối tượng được giao: user, supplier, department, team hoặc org_unit.',
    name: 'target_kind',
    type: 'varchar',
    length: 32,
  })
  targetKind!: InformationTargetKind;
  @Column({
    comment:
      'Người dùng phải phản hồi assignment này (null = thuộc supplier/org unit được giao).',
    name: 'respondent_user_id',
    type: 'uuid',
    nullable: true,
  })
  respondentUserId!: string | null;
  @Column({
    comment: 'Nhà cung cấp được giao (liên kết supplier_profiles).',
    name: 'supplier_id',
    type: 'uuid',
    nullable: true,
  })
  supplierId!: string | null;
  @Column({
    comment: 'Đơn vị tổ chức/phòng ban được giao.',
    name: 'org_unit_id',
    type: 'uuid',
    nullable: true,
  })
  orgUnitId!: string | null;
  @Column({
    comment:
      'Hàng hóa liên quan cụ thể ở cấp assignment (khi scope theo supplier+item).',
    name: 'item_id',
    type: 'uuid',
    nullable: true,
  })
  itemId!: string | null;
  @Column({
    comment:
      'Khóa phạm vi duy nhất trong yêu cầu để chống trùng assignment (duy nhất cùng request_id).',
    name: 'scope_key',
    type: 'varchar',
    length: 255,
  })
  scopeKey!: string;
  @Column({
    comment:
      'Ảnh chụp (snapshot) thông tin liên quan tại thời điểm phát hành để truy vết.',
    type: 'simple-json',
  })
  snapshot!: Record<string, unknown>;
  @Column({
    comment: 'Trạng thái xử lý hiện tại của bản ghi.',
    type: 'varchar',
    length: 24,
    default: 'pending',
  })
  status!: InformationAssignmentStatus;
  @Column({
    comment:
      'Hạn phản hồi của assignment này (snapshot tại thời điểm phát hành/gia hạn).',
    name: 'due_date',
    type: timestampColumnType,
    nullable: true,
  })
  dueDate!: Date | null;
  @Column({
    comment: 'Phản hồi hiện tại của assignment (null nếu chưa bắt đầu).',
    name: 'response_id',
    type: 'uuid',
    nullable: true,
  })
  responseId!: string | null;
  @Column({
    comment: 'Phần trăm tiến độ hoàn thành (0–100).',
    name: 'progress',
    type: 'integer',
    default: 0,
  })
  progress!: number;
  @Column({
    comment: 'Thời điểm gửi nhắc hạn gần nhất.',
    name: 'last_reminded_at',
    type: timestampColumnType,
    nullable: true,
  })
  lastRemindedAt!: Date | null;
  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
