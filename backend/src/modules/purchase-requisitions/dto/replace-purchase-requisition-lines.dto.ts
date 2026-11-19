import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  Min,
  ValidateNested,
} from 'class-validator';
import { PurchaseRequisitionLineInputDto } from './create-purchase-requisition.dto';

export class ReplacePurchaseRequisitionLinesDto {
  @ApiProperty({
    description: 'Expected PR line_version for optimistic concurrency',
  })
  @IsInt()
  @Min(1)
  lineVersion!: number;

  @ApiProperty({ type: [PurchaseRequisitionLineInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PurchaseRequisitionLineInputDto)
  lines!: PurchaseRequisitionLineInputDto[];
}
