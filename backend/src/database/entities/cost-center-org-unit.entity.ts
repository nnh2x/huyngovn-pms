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
    comment: 'Định danh duy nhất của bản ghi CostCenterOrgUnit.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi CostCenterOrgUnit.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường costCenterId.',
    name: 'cost_center_id',
    type: 'uuid',
  })
  costCenterId!: string;

  @ManyToOne(() => CostCenter, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cost_center_id' })
  costCenter!: CostCenter;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường orgUnitId.',
    name: 'org_unit_id',
    type: 'uuid',
  })
  orgUnitId!: string;

  @ManyToOne(() => OrgUnit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'org_unit_id' })
  orgUnit!: OrgUnit;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi CostCenterOrgUnit.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
