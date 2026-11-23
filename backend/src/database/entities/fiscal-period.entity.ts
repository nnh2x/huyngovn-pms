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
    comment: 'Định danh duy nhất của bản ghi FiscalPeriod.',
  })
  id!: string;

  @Index()
  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường fiscalYearId.',
    name: 'fiscal_year_id',
    type: 'uuid',
  })
  fiscalYearId!: string;

  @ManyToOne(() => FiscalYear, (y) => y.periods, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'fiscal_year_id' })
  fiscalYear!: FiscalYear;

  @Column({
    comment: 'Giá trị của trường code trong bản ghi FiscalPeriod.',
    type: 'varchar',
    length: 32,
  })
  code!: string;

  @Column({
    comment: 'Giá trị của trường granularity trong bản ghi FiscalPeriod.',
    type: 'varchar',
    length: 16,
  })
  granularity!: FiscalPeriodGranularity;

  @Column({
    comment: 'Giá trị của trường periodIndex trong bản ghi FiscalPeriod.',
    name: 'period_index',
    type: 'int',
  })
  periodIndex!: number;

  @Column({
    comment: 'Giá trị của trường startsOn trong bản ghi FiscalPeriod.',
    name: 'starts_on',
    type: 'date',
  })
  startsOn!: string;

  @Column({
    comment: 'Giá trị của trường endsOn trong bản ghi FiscalPeriod.',
    name: 'ends_on',
    type: 'date',
  })
  endsOn!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi FiscalPeriod.',
    type: 'varchar',
    length: 16,
    default: 'open',
  })
  status!: FiscalPeriodStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi FiscalPeriod.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi FiscalPeriod gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
