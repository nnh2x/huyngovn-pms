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
import { CreateGoodsReturnDto } from './dto/create-goods-return.dto';
import { PostGoodsReceiptDto } from './dto/create-goods-receipt.dto';
import { GoodsReceiptsService } from './goods-receipts.service';
import { GoodsReturnsService } from './goods-returns.service';

@ApiTags('goods-receipts')
@ApiBearerAuth()
@Controller('goods-receipts')
export class GoodsReceiptsController {
  constructor(
    private readonly receipts: GoodsReceiptsService,
    private readonly returns: GoodsReturnsService,
  ) {}

  @Get(':id')
  @Roles('buyer', 'platform_admin')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.receipts.get(id, user);
  }

  @Post(':id/goods-returns')
  @Roles('buyer', 'platform_admin')
  createReturn(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateGoodsReturnDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.returns.createFromReceipt(id, dto, user);
  }

  @Post(':id/post')
  @Roles('buyer', 'platform_admin')
  post(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PostGoodsReceiptDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.receipts.post(id, dto, user);
  }
}
