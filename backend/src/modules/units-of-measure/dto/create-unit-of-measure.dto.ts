import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

export class CreateUnitOfMeasureDto {
  @ApiProperty({ example: 'EA' })
  @IsString()
  @Length(1, 32)
  code!: string;

  @ApiProperty({ example: 'Each' })
  @IsString()
  @Length(1, 255)
  name!: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 10, default: 4 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10)
  decimalPrecision?: number;

  @ApiPropertyOptional({ enum: ['half_up', 'down', 'up'] })
  @IsOptional()
  @IsIn(['half_up', 'down', 'up'])
  roundingPolicy?: 'half_up' | 'down' | 'up';
}
