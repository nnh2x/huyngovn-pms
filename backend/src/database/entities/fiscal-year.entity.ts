import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { FiscalPeriod } from './fiscal-period.entity';

export type FiscalYearStatus = 'open' | 'closed';

@Entity({ name: 'fiscal_years' })
@Index(['tenantId', 'code'], { unique: true })
export class FiscalYear {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của năm tài chính.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của năm tài chính.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Mã nghiệp vụ duy nhất dùng để nhận diện bản ghi.',
    type: 'varchar',
    length: 32,
  })
  code!: string;

  @Column({
    comment: 'Ngày bắt đầu hiệu lực của kỳ tài chính.',
    name: 'starts_on',
    type: 'date',
  })
  startsOn!: string;

  @Column({
    comment: 'Ngày kết thúc hiệu lực của kỳ tài chính.',
    name: 'ends_on',
    type: 'date',
  })
  endsOn!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của năm tài chính.',
    type: 'varchar',
    length: 16,
    default: 'open',
  })
  status!: FiscalYearStatus;

  @OneToMany(() => FiscalPeriod, (p) => p.fiscalYear)
  periods!: FiscalPeriod[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo năm tài chính.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật năm tài chính gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
