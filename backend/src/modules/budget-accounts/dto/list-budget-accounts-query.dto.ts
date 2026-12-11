import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

/**
 * List query for budget accounts. Extends the shared pagination DTO so
 * every accepted query param (`fiscalPeriodId`, `page`, `limit`,
 * `search`) is whitelisted by the global ValidationPipe — mixing a
 * `@Query()` DTO with separate `@Query('fiscalPeriodId')` primitives
 * made the pipe reject `fiscalPeriodId` as an unknown property.
 */
export class ListBudgetAccountsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Only accounts of this fiscal period.' })
  @IsOptional()
  @IsString()
  @MaxLength(36)
  fiscalPeriodId?: string;
}
