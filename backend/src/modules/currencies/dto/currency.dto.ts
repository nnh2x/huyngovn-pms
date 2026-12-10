import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

export class CreateCurrencyDto {
  @ApiProperty({ example: 'USD' }) @IsString() @Length(3, 3) code!: string;
  @ApiProperty({ example: 'US Dollar' })
  @IsString()
  @Length(1, 100)
  name!: string;
  @ApiProperty({ required: false, example: '$' })
  @IsOptional()
  @IsString()
  @Length(1, 8)
  symbol?: string;
  @ApiProperty({ required: false, default: 2 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(6)
  decimalPlaces?: number;
}

export class UpdateCurrencyDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  name?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(1, 8)
  symbol?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(6)
  decimalPlaces?: number;
  @ApiProperty({ required: false, enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: 'active' | 'inactive';
}

export class UpsertCurrencyRateDto {
  @ApiProperty() @IsUUID() fromCurrencyId!: string;
  @ApiProperty() @IsUUID() toCurrencyId!: string;
  @ApiProperty({ example: 25400.5 })
  @IsNumber({ maxDecimalPlaces: 10 })
  @Min(0.0000000001)
  rate!: number;
}

export class SyncCurrenciesDto {
  @ApiProperty({
    example: 'EUR',
    description: 'Base currency for imported exchange rates.',
  })
  @IsString()
  @Length(3, 3)
  baseCurrencyCode!: string;
}
