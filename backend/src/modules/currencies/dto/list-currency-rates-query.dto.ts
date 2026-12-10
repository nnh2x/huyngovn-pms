import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ListCurrencyRatesQueryDto extends PaginationQueryDto {
  @ApiProperty({
    description: 'Currency whose incoming and outgoing rates are requested.',
  })
  @IsUUID()
  currencyId!: string;

  @ApiProperty({
    required: false,
    description: 'Filter by currency, rate, date, or source.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
