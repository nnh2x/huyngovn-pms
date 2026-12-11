import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class PaginationQueryDto {
  // No initializers on purpose: `undefined` means "not requested", which
  // lets list endpoints distinguish "return everything" (dropdown/lookup
  // callers) from an explicit `?page=&limit=` request (paginated tables).
  // `paginationSkipTake` still defaults an explicit request to page 1 /
  // limit 20, so always-paginated endpoints are unaffected.
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  // Keyword search shared by the paginated master/list endpoints. It
  // lives on the base DTO (whitelisted by the global ValidationPipe) so
  // controllers adding a separate `@Query('search')` primitive — or a
  // module DTO extending this class — never trip
  // `property search should not exist`. Services that accept `search`
  // read it from their own primitive param / DTO field; the rest ignore it.
  @ApiPropertyOptional({ description: 'Free-text keyword filter.' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

/** True when the caller explicitly asked for a page (`?page=` or `?limit=`). */
export function isPaginatedQuery(query: PaginationQueryDto): boolean {
  return query.page !== undefined || query.limit !== undefined;
}

export function paginationSkipTake(query: PaginationQueryDto): {
  skip: number;
  take: number;
  page: number;
  limit: number;
} {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  return { skip: (page - 1) * limit, take: limit, page, limit };
}

export type PaginatedResult<T> = {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

export function toPaginatedResult<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
): PaginatedResult<T> {
  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
