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
    comment: 'Định danh duy nhất của cấu hình nghiệp vụ mua sắm.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của cấu hình nghiệp vụ mua sắm.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Tập cấu hình nghiệp vụ mua sắm của tenant.',
    type: 'simple-json',
    default: '{}',
  })
  settings!: ProcurementSettings;

  @CreateDateColumn({
    comment: 'Thời điểm tạo cấu hình nghiệp vụ mua sắm.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật cấu hình nghiệp vụ mua sắm gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
