import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class InviteSourcingSuppliersDto {
  @ApiProperty({
    type: [String],
    description: 'Active buyer–supplier link IDs',
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  buyerSupplierRelationshipIds?: string[];

  @ApiProperty({
    type: [String],
    description:
      'Approved supplier directory profile IDs to invite (a buyer–supplier link is created on the fly when none exists yet).',
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  supplierProfileIds?: string[];

  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;
}
