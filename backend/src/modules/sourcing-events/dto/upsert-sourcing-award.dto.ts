import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class SourcingAwardAllocationDto {
  @ApiProperty()
  @IsUUID()
  sourcingEventLineId!: string;

  @ApiProperty()
  @IsUUID()
  supplierQuotationId!: string;

  @ApiProperty()
  @IsUUID()
  supplierQuotationLineId!: string;

  @ApiProperty({ example: '400.00' })
  @IsString()
  @IsNotEmpty()
  awardedAmount!: string;
}

export class UpsertSourcingAwardDto {
  @ApiProperty({ type: [SourcingAwardAllocationDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SourcingAwardAllocationDto)
  allocations!: SourcingAwardAllocationDto[];
}

export class ApproveSourcingAwardDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  idempotencyKey!: string;
}
