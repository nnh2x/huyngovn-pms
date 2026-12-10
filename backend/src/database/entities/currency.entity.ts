import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'currencies' })
@Index(['tenantId', 'code'], { unique: true })
export class Currency {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'tenant_id', type: 'uuid' }) tenantId!: string;
  @Column({ type: 'varchar', length: 3 }) code!: string;
  @Column({ type: 'varchar', length: 100 }) name!: string;
  @Column({ type: 'varchar', length: 8, nullable: true }) symbol!:
    string | null;
  @Column({ name: 'decimal_places', type: 'smallint', default: 2 })
  decimalPlaces!: number;
  @Column({ type: 'varchar', length: 16, default: 'active' }) status!:
    'active' | 'inactive';
  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
