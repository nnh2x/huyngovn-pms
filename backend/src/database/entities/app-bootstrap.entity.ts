import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

/** Placeholder schema for PMS-16 migration smoke tests. */
@Entity({ name: 'app_bootstrap' })
export class AppBootstrap {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'product_code', type: 'varchar', length: 64, default: 'pms' })
  productCode!: string;

  @Column({
    name: 'schema_version',
    type: 'varchar',
    length: 32,
    default: '0.1.0',
  })
  schemaVersion!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
