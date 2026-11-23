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
import { User } from './user.entity';

@Entity({ name: 'cost_center_budget_managers' })
@Index(['costCenterId', 'userId'], { unique: true })
export class CostCenterBudgetManager {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi CostCenterBudgetManager.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi CostCenterBudgetManager.',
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
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường userId.',
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi CostCenterBudgetManager.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
