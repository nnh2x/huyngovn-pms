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
    comment: 'Định danh duy nhất của fiscal period.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh fiscal year liên quan.',
    name: 'fiscal_year_id',
    type: 'uuid',
  })
  fiscalYearId!: string;

  @ManyToOne(() => FiscalYear, (y) => y.periods, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'fiscal_year_id' })
  fiscalYear!: FiscalYear;

  @Column({
    comment: 'Giá trị code của fiscal period.',
    type: 'varchar',
    length: 32,
  })
  code!: string;

  @Column({
    comment: 'Giá trị granularity của fiscal period.',
    type: 'varchar',
    length: 16,
  })
  granularity!: FiscalPeriodGranularity;

  @Column({
    comment: 'Giá trị period index của fiscal period.',
    name: 'period_index',
    type: 'int',
  })
  periodIndex!: number;

  @Column({
    comment: 'Giá trị starts on của fiscal period.',
    name: 'starts_on',
    type: 'date',
  })
  startsOn!: string;

  @Column({
    comment: 'Giá trị ends on của fiscal period.',
    name: 'ends_on',
    type: 'date',
  })
  endsOn!: string;

  @Column({
    comment: 'Trạng thái hiện tại của fiscal period.',
    type: 'varchar',
    length: 16,
    default: 'open',
  })
  status!: FiscalPeriodStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo fiscal period.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật fiscal period gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
