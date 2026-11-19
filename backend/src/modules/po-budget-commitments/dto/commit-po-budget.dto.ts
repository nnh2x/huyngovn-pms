import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class CommitPoBudgetLineDto {
  @ApiProperty()
  @IsUUID()
  purchaseRequisitionLineId!: string;

  @ApiProperty({ example: '100.00' })
  @IsString()
  @IsNotEmpty()
  amount!: string;
}

export class CommitPoBudgetDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  purchaseOrderReference!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  idempotencyKey!: string;

  @ApiProperty({ type: [CommitPoBudgetLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CommitPoBudgetLineDto)
  lines!: CommitPoBudgetLineDto[];

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  finalize?: boolean;
}
