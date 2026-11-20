import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type ProcurementSettings = {
  defaultCurrency?: string;
  defaultPaymentTermsDays?: number;
  defaultIncoterm?: string;
  defaultTaxRatePercent?: number;
  receivingTolerancePercent?: number;
  invoiceQtyTolerancePercent?: number;
  invoicePriceTolerancePercent?: number;
};

@Entity({ name: 'procurement_configs' })
export class ProcurementConfig {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ type: 'simple-json', default: '{}' })
  settings!: ProcurementSettings;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
