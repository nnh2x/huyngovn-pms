import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'number_sequences' })
@Index(['tenantId', 'sequenceKey'], { unique: true })
export class NumberSequence {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bộ đếm sinh số chứng từ.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của bộ đếm sinh số chứng từ.',
    name: 'tenant_id',
    type: 'uuid',
    nullable: true,
  })
  tenantId!: string | null;

  @Column({
    comment: 'Khóa nhận diện chuỗi sinh số chứng từ.',
    name: 'sequence_key',
    type: 'varchar',
    length: 64,
  })
  sequenceKey!: string;

  @Column({
    comment: 'Giá trị số cuối cùng đã cấp cho chuỗi số chứng từ.',
    name: 'last_value',
    type: 'integer',
    default: 0,
  })
  lastValue!: number;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bộ đếm sinh số chứng từ gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
