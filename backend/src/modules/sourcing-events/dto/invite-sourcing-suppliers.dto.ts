import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class InviteSourcingSuppliersDto {
  @ApiProperty({
    type: [String],
    description: 'Active buyer–supplier link IDs',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  buyerSupplierRelationshipIds!: string[];

  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;
}
