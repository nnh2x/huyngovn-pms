import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { FiscalYear } from './fiscal-year.entity';

export type FiscalPeriodStatus = 'open' | 'closed';
export type FiscalPeriodGranularity = 'month' | 'quarter';

@Entity({ name: 'fiscal_periods' })
@Index(['fiscalYearId', 'code'], { unique: true })
export class FiscalPeriod {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của kỳ tài chính.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh năm tài chính của kỳ tài chính.',
    name: 'fiscal_year_id',
    type: 'uuid',
  })
  fiscalYearId!: string;

  @ManyToOne(() => FiscalYear, (y) => y.periods, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'fiscal_year_id' })
  fiscalYear!: FiscalYear;

  @Column({
    comment: 'Mã nghiệp vụ duy nhất dùng để nhận diện bản ghi.',
    type: 'varchar',
    length: 32,
  })
  code!: string;

  @Column({
    comment: 'Độ chi tiết của kỳ tài chính, ví dụ tháng hoặc quý.',
    type: 'varchar',
    length: 16,
  })
  granularity!: FiscalPeriodGranularity;

  @Column({
    comment: 'Số thứ tự của kỳ trong năm tài chính.',
    name: 'period_index',
    type: 'int',
  })
  periodIndex!: number;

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
    comment: 'Trạng thái xử lý hiện tại của kỳ tài chính.',
    type: 'varchar',
    length: 16,
    default: 'open',
  })
  status!: FiscalPeriodStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo kỳ tài chính.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật kỳ tài chính gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
