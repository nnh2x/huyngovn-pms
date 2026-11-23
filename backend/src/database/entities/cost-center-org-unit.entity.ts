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
    comment: 'Định danh duy nhất của cost center org unit.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu cost center org unit.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh cost center liên quan.',
    name: 'cost_center_id',
    type: 'uuid',
  })
  costCenterId!: string;

  @ManyToOne(() => CostCenter, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cost_center_id' })
  costCenter!: CostCenter;

  @Column({
    comment: 'Định danh org unit liên quan.',
    name: 'org_unit_id',
    type: 'uuid',
  })
  orgUnitId!: string;

  @ManyToOne(() => OrgUnit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'org_unit_id' })
  orgUnit!: OrgUnit;

  @CreateDateColumn({
    comment: 'Thời điểm tạo cost center org unit.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
