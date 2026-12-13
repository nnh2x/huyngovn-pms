import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import type { PurchaseRequisitionStatus } from '../../../database/entities/purchase-requisition.entity';

const PR_STATUSES: PurchaseRequisitionStatus[] = [
  'draft',
  'submitted',
  'pending_approval',
  'approved',
  'returned',
  'closed',
  'cancelled',
  'recalled',
  'rejected',
];

export class ListPurchaseRequisitionsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description:
      'Platform admins only: limit the list to one tenant. Omit to list PRs across all tenants.',
  })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiPropertyOptional({ enum: PR_STATUSES })
  @IsOptional()
  @IsEnum(PR_STATUSES)
  status?: PurchaseRequisitionStatus;

  @ApiPropertyOptional({
    description: 'Filter by requester (người yêu cầu)',
  })
  @IsOptional()
  @IsUUID()
  requesterUserId?: string;

  @ApiPropertyOptional({
    description: 'Filter by creator (người tạo)',
  })
  @IsOptional()
  @IsUUID()
  createdByUserId?: string;

  @ApiPropertyOptional({
    description: 'Filter PRs with lines tied to this org unit',
  })
  @IsOptional()
  @IsUUID()
  orgUnitId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  createdFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  createdTo?: string;

  @ApiPropertyOptional({
    description: 'Document number contains (case-insensitive)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  q?: string;
}
