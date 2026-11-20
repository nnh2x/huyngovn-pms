import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import type { PoDeliveryTrackingStatus } from '../../../database/entities/po-delivery-shipment.entity';

const TRACKING: PoDeliveryTrackingStatus[] = [
  'not_started',
  'picked_up',
  'in_transit',
  'delivered',
  'exception',
];

export class UpdateDeliveryTrackingDto {
  @ApiPropertyOptional({ enum: TRACKING })
  @IsOptional()
  @IsIn(TRACKING)
  trackingStatus?: PoDeliveryTrackingStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  trackingReference?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['planned', 'in_transit', 'delivered', 'cancelled'])
  status?: 'planned' | 'in_transit' | 'delivered' | 'cancelled';
}
