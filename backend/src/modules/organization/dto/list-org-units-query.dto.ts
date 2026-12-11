import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

/**
 * List query for org units (`page`/`limit`/`search` inherited).
 * `tenantId` (platform-admin scope override) must live on the DTO for
 * the same ValidationPipe whitelist reason as the other list DTOs.
 */
export class ListOrgUnitsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Tenant scope override (platform_admin only).',
  })
  @IsOptional()
  @IsString()
  @MaxLength(36)
  tenantId?: string;
}
