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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'cost_center_id', type: 'uuid' })
  costCenterId!: string;

  @ManyToOne(() => CostCenter, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cost_center_id' })
  costCenter!: CostCenter;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
