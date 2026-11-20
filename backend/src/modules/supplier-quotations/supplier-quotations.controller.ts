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
import { CreateSupplierQuotationDto } from './dto/create-supplier-quotation.dto';
import { SubmitSupplierQuotationDto } from './dto/submit-supplier-quotation.dto';
import { SupplierQuotationsService } from './supplier-quotations.service';

@ApiTags('supplier-quotations')
@ApiBearerAuth()
@Controller('supplier-quotations')
export class SupplierQuotationsController {
  constructor(private readonly service: SupplierQuotationsService) {}

  @Post()
  @Roles('supplier')
  create(
    @Body() dto: CreateSupplierQuotationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.create(dto, user);
  }

  @Get(':id')
  @Roles('supplier')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.get(id, user);
  }

  @Post(':id/submit')
  @Roles('supplier')
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitSupplierQuotationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.submit(id, dto, user);
  }

  @Post(':id/withdraw')
  @Roles('supplier')
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.withdraw(id, user);
  }
}
