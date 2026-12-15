import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

/** Business-domain filter keys understood by NotificationsService. */
export const NOTIFICATION_DOMAINS = [
  'approval',
  'sourcing',
  'purchase_order',
  'finance',
  'information',
  'system',
] as const;

export class ListNotificationInboxQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: ['all', 'unread'],
    default: 'all',
    description:
      'Read-state filter (`search` is inherited from PaginationQueryDto).',
  })
  @IsOptional()
  @IsIn(['all', 'unread'])
  status?: 'all' | 'unread';

  @ApiPropertyOptional({
    enum: NOTIFICATION_DOMAINS,
    description: 'Business-domain filter over event_type prefixes.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  type?: string;
}
