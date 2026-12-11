import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

/**
 * List query for approval workflows (`page`/`limit`/`search` inherited).
 * `status` must live on the DTO: with a `@Query()` DTO param present,
 * the global ValidationPipe rejects any query property it does not know.
 */
export class ListApprovalWorkflowsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['draft', 'active', 'retired'] })
  @IsOptional()
  @IsIn(['draft', 'active', 'retired'])
  status?: string;
}
