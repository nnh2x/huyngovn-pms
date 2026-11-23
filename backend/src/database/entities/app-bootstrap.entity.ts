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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi AppBootstrap.',
  })
  id!: string;

  @Column({
    comment: 'Giá trị của trường productCode trong bản ghi AppBootstrap.',
    name: 'product_code',
    type: 'varchar',
    length: 64,
    default: 'pms',
  })
  productCode!: string;

  @Column({
    comment: 'Giá trị của trường schemaVersion trong bản ghi AppBootstrap.',
    name: 'schema_version',
    type: 'varchar',
    length: 32,
    default: '0.1.0',
  })
  schemaVersion!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi AppBootstrap.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi AppBootstrap gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
