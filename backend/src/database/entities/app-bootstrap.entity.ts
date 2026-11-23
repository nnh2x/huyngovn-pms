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
    comment: 'Định danh duy nhất của thông tin khởi tạo ứng dụng.',
  })
  id!: string;

  @Column({
    comment: 'Mã sản phẩm dùng để nhận diện ứng dụng khi khởi tạo.',
    name: 'product_code',
    type: 'varchar',
    length: 64,
    default: 'pms',
  })
  productCode!: string;

  @Column({
    comment: 'Phiên bản lược đồ dữ liệu mà ứng dụng đã khởi tạo.',
    name: 'schema_version',
    type: 'varchar',
    length: 32,
    default: '0.1.0',
  })
  schemaVersion!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo thông tin khởi tạo ứng dụng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật thông tin khởi tạo ứng dụng gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
