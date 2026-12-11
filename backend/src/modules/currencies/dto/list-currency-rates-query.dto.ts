import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ListCurrencyRatesQueryDto extends PaginationQueryDto {
  @ApiProperty({
    description: 'Currency whose incoming and outgoing rates are requested.',
  })
  @IsUUID()
  currencyId!: string;

  // `search` inherited from PaginationQueryDto.
}
