import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'currency_exchange_rates' })
@Index(['tenantId', 'fromCurrencyId', 'toCurrencyId'], { unique: true })
export class CurrencyExchangeRate {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'tenant_id', type: 'uuid' }) tenantId!: string;
  @Column({ name: 'from_currency_id', type: 'uuid' }) fromCurrencyId!: string;
  @Column({ name: 'to_currency_id', type: 'uuid' }) toCurrencyId!: string;
  @Column({ type: 'decimal', precision: 20, scale: 10 }) rate!: string;
  @Column({ name: 'rate_date', type: 'date' }) rateDate!: string;
  @Column({ type: 'varchar', length: 32, default: 'manual' }) source!: string;
  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
