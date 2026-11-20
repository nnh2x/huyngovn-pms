import { Body, Controller, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { UpdateDeliveryTrackingDto } from './dto/update-delivery-tracking.dto';
import { PoDeliveryShipmentsService } from './po-delivery-shipments.service';

@ApiTags('delivery-shipments')
@ApiBearerAuth()
@Controller('delivery-shipments')
export class DeliveryShipmentsController {
  constructor(private readonly shipments: PoDeliveryShipmentsService) {}

  @Patch(':id/tracking')
  @Roles('buyer', 'platform_admin', 'supplier')
  updateTracking(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDeliveryTrackingDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.shipments.updateTracking(id, dto, user);
  }
}
