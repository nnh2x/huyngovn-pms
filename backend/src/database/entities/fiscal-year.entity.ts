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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ type: 'varchar', length: 32 })
  code!: string;

  @Column({ name: 'starts_on', type: 'date' })
  startsOn!: string;

  @Column({ name: 'ends_on', type: 'date' })
  endsOn!: string;

  @Column({ type: 'varchar', length: 16, default: 'open' })
  status!: FiscalYearStatus;

  @OneToMany(() => FiscalPeriod, (p) => p.fiscalYear)
  periods!: FiscalPeriod[];

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
