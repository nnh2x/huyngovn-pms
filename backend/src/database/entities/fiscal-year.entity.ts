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
    comment: 'Định danh duy nhất của fiscal year.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu fiscal year.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị code của fiscal year.',
    type: 'varchar',
    length: 32,
  })
  code!: string;

  @Column({
    comment: 'Giá trị starts on của fiscal year.',
    name: 'starts_on',
    type: 'date',
  })
  startsOn!: string;

  @Column({
    comment: 'Giá trị ends on của fiscal year.',
    name: 'ends_on',
    type: 'date',
  })
  endsOn!: string;

  @Column({
    comment: 'Trạng thái hiện tại của fiscal year.',
    type: 'varchar',
    length: 16,
    default: 'open',
  })
  status!: FiscalYearStatus;

  @OneToMany(() => FiscalPeriod, (p) => p.fiscalYear)
  periods!: FiscalPeriod[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo fiscal year.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật fiscal year gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
