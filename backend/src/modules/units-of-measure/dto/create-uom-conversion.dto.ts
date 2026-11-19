import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsPositive, IsUUID } from 'class-validator';

export class CreateUomConversionDto {
  @ApiProperty()
  @IsUUID()
  fromUomId!: string;

  @ApiProperty()
  @IsUUID()
  toUomId!: string;

  @ApiProperty({
    example: 12,
    description: 'Quantity in fromUom × factor = quantity in toUom',
  })
  @IsNumber({ maxDecimalPlaces: 10 })
  @IsPositive()
  factor!: number;
}
