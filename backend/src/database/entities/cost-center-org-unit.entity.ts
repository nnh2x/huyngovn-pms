import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { CostCenter } from './cost-center.entity';
import { OrgUnit } from './org-unit.entity';

@Entity({ name: 'cost_center_org_units' })
@Index(['costCenterId', 'orgUnitId'], { unique: true })
export class CostCenterOrgUnit {
  @PrimaryGeneratedColumn('uuid', {
    comment:
      'Định danh duy nhất của liên kết trung tâm chi phí với đơn vị tổ chức.',
  })
  id!: string;

  @Index()
  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của liên kết trung tâm chi phí với đơn vị tổ chức.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh trung tâm chi phí của liên kết trung tâm chi phí với đơn vị tổ chức.',
    name: 'cost_center_id',
    type: 'uuid',
  })
  costCenterId!: string;

  @ManyToOne(() => CostCenter, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cost_center_id' })
  costCenter!: CostCenter;

  @Column({
    comment:
      'Định danh đơn vị tổ chức của liên kết trung tâm chi phí với đơn vị tổ chức.',
    name: 'org_unit_id',
    type: 'uuid',
  })
  orgUnitId!: string;

  @ManyToOne(() => OrgUnit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'org_unit_id' })
  orgUnit!: OrgUnit;

  @CreateDateColumn({
    comment: 'Thời điểm tạo liên kết trung tâm chi phí với đơn vị tổ chức.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
