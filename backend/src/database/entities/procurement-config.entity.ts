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
    comment: 'Định danh duy nhất của procurement config.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Định danh tenant sở hữu procurement config.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị settings của procurement config.',
    type: 'simple-json',
    default: '{}',
  })
  settings!: ProcurementSettings;

  @CreateDateColumn({
    comment: 'Thời điểm tạo procurement config.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật procurement config gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
