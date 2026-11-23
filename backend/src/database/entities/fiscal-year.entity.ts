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
    comment: 'Định danh duy nhất của bản ghi FiscalYear.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi FiscalYear.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường code trong bản ghi FiscalYear.',
    type: 'varchar',
    length: 32,
  })
  code!: string;

  @Column({
    comment: 'Giá trị của trường startsOn trong bản ghi FiscalYear.',
    name: 'starts_on',
    type: 'date',
  })
  startsOn!: string;

  @Column({
    comment: 'Giá trị của trường endsOn trong bản ghi FiscalYear.',
    name: 'ends_on',
    type: 'date',
  })
  endsOn!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi FiscalYear.',
    type: 'varchar',
    length: 16,
    default: 'open',
  })
  status!: FiscalYearStatus;

  @OneToMany(() => FiscalPeriod, (p) => p.fiscalYear)
  periods!: FiscalPeriod[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi FiscalYear.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi FiscalYear gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
