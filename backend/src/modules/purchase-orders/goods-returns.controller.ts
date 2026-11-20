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
import {
  SubmitGoodsReturnDto,
  SupplierGoodsReturnResponseDto,
} from './dto/create-goods-return.dto';
import { GoodsReturnsService } from './goods-returns.service';

@ApiTags('goods-returns')
@ApiBearerAuth()
@Controller('goods-returns')
export class GoodsReturnsController {
  constructor(private readonly returns: GoodsReturnsService) {}

  @Get(':id')
  @Roles('buyer', 'platform_admin', 'supplier')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.returns.get(id, user);
  }

  @Get(':id/events')
  @Roles('buyer', 'platform_admin', 'supplier')
  events(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.returns.listEvents(id, user);
  }

  @Post(':id/submit')
  @Roles('buyer', 'platform_admin')
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitGoodsReturnDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.returns.submit(id, dto, user);
  }

  @Post(':id/supplier-response')
  @Roles('supplier')
  supplierResponse(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SupplierGoodsReturnResponseDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.returns.supplierResponse(id, dto, user);
  }
}
