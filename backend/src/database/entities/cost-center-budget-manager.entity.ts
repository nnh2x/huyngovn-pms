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
    comment:
      'Định danh duy nhất của người quản lý ngân sách của trung tâm chi phí.',
  })
  id!: string;

  @Index()
  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của người quản lý ngân sách của trung tâm chi phí.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh trung tâm chi phí của người quản lý ngân sách của trung tâm chi phí.',
    name: 'cost_center_id',
    type: 'uuid',
  })
  costCenterId!: string;

  @ManyToOne(() => CostCenter, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cost_center_id' })
  costCenter!: CostCenter;

  @Column({
    comment:
      'Định danh người dùng của người quản lý ngân sách của trung tâm chi phí.',
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @CreateDateColumn({
    comment: 'Thời điểm tạo người quản lý ngân sách của trung tâm chi phí.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
