import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ListCurrenciesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Search currency code, name, or symbol.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
