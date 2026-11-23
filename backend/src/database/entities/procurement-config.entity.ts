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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi ProcurementConfig.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi ProcurementConfig.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường settings trong bản ghi ProcurementConfig.',
    type: 'simple-json',
    default: '{}',
  })
  settings!: ProcurementSettings;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi ProcurementConfig.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi ProcurementConfig gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
