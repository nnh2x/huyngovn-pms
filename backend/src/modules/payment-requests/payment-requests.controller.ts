import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { PostPaymentRequestDto } from './dto/create-payment-request.dto';
import { PaymentRequestsService } from './payment-requests.service';

@ApiTags('payment-requests')
@ApiBearerAuth()
@Controller('payment-requests')
export class PaymentRequestsController {
  constructor(private readonly payments: PaymentRequestsService) {}

  @Get(':id')
  @Roles('buyer', 'platform_admin')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.payments.get(id, user);
  }

  @Post(':id/post')
  @Roles('buyer', 'platform_admin')
  post(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PostPaymentRequestDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.payments.post(id, dto, user);
  }
}
