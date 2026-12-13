import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  PaginationQueryDto,
  isPaginatedQuery,
} from '../../common/dto/pagination-query.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import {
  CreateDeliveryTermDto,
  CreatePaymentMethodDto,
  CreatePaymentTermDto,
  CreateShippingMethodDto,
  DuplicateTermDto,
  UpdateDeliveryTermDto,
  UpdatePaymentMethodDto,
  UpdatePaymentTermDto,
  UpdateShippingMethodDto,
} from './dto/procurement-terms.dto';
import { ProcurementTermsService } from './procurement-terms.service';

@ApiTags('procurement-terms')
@ApiBearerAuth()
@Controller('procurement-terms')
export class ProcurementTermsController {
  constructor(private readonly terms: ProcurementTermsService) {}

  // ---------- payment methods ----------

  @Get('payment-methods')
  @Roles('buyer', 'supplier', 'platform_admin')
  listPaymentMethods(
    @CurrentUser() user: RequestUser,
    @Query('activeOnly') activeOnly?: string,
  ) {
    return this.terms.listPaymentMethods(user, activeOnly === 'true');
  }

  @Post('payment-methods')
  @Roles('buyer', 'platform_admin')
  createPaymentMethod(
    @Body() dto: CreatePaymentMethodDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.createPaymentMethod(dto, user);
  }

  @Patch('payment-methods/:id')
  @Roles('buyer', 'platform_admin')
  updatePaymentMethod(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentMethodDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.updatePaymentMethod(id, dto, user);
  }

  // ---------- shipping methods ----------

  @Get('shipping-methods')
  @Roles('buyer', 'supplier', 'platform_admin')
  listShippingMethods(
    @CurrentUser() user: RequestUser,
    @Query('activeOnly') activeOnly?: string,
  ) {
    return this.terms.listShippingMethods(user, activeOnly === 'true');
  }

  @Post('shipping-methods')
  @Roles('buyer', 'platform_admin')
  createShippingMethod(
    @Body() dto: CreateShippingMethodDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.createShippingMethod(dto, user);
  }

  @Patch('shipping-methods/:id')
  @Roles('buyer', 'platform_admin')
  updateShippingMethod(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateShippingMethodDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.updateShippingMethod(id, dto, user);
  }

  // ---------- payment terms ----------

  @Get('payment-terms')
  @Roles('buyer', 'supplier', 'platform_admin')
  listPaymentTerms(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('paymentType') paymentType?: string,
  ) {
    return this.terms.listPaymentTerms(user, {
      ...(isPaginatedQuery(query) ? query : {}),
      search,
      status,
      paymentType,
    });
  }

  @Get('payment-terms/active')
  @Roles('buyer', 'supplier', 'platform_admin')
  listActivePaymentTerms(@CurrentUser() user: RequestUser) {
    return this.terms.listActivePaymentTerms(user);
  }

  @Get('payment-terms/:id')
  @Roles('buyer', 'supplier', 'platform_admin')
  getPaymentTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.getPaymentTerm(id, user);
  }

  @Post('payment-terms')
  @Roles('buyer', 'platform_admin')
  createPaymentTerm(
    @Body() dto: CreatePaymentTermDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.createPaymentTerm(dto, user);
  }

  @Patch('payment-terms/:id')
  @Roles('buyer', 'platform_admin')
  updatePaymentTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentTermDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.updatePaymentTerm(id, dto, user);
  }

  @Post('payment-terms/:id/duplicate')
  @Roles('buyer', 'platform_admin')
  duplicatePaymentTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DuplicateTermDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.duplicatePaymentTerm(id, dto, user);
  }

  @Delete('payment-terms/:id')
  @Roles('buyer', 'platform_admin')
  deletePaymentTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.deletePaymentTerm(id, user);
  }

  // ---------- delivery terms ----------

  @Get('delivery-terms')
  @Roles('buyer', 'supplier', 'platform_admin')
  listDeliveryTerms(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    return this.terms.listDeliveryTerms(user, {
      ...(isPaginatedQuery(query) ? query : {}),
      search,
      status,
    });
  }

  @Get('delivery-terms/active')
  @Roles('buyer', 'supplier', 'platform_admin')
  listActiveDeliveryTerms(@CurrentUser() user: RequestUser) {
    return this.terms.listActiveDeliveryTerms(user);
  }

  @Get('delivery-terms/:id')
  @Roles('buyer', 'supplier', 'platform_admin')
  getDeliveryTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.getDeliveryTerm(id, user);
  }

  @Post('delivery-terms')
  @Roles('buyer', 'platform_admin')
  createDeliveryTerm(
    @Body() dto: CreateDeliveryTermDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.createDeliveryTerm(dto, user);
  }

  @Patch('delivery-terms/:id')
  @Roles('buyer', 'platform_admin')
  updateDeliveryTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDeliveryTermDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.updateDeliveryTerm(id, dto, user);
  }

  @Post('delivery-terms/:id/duplicate')
  @Roles('buyer', 'platform_admin')
  duplicateDeliveryTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DuplicateTermDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.duplicateDeliveryTerm(id, dto, user);
  }

  @Delete('delivery-terms/:id')
  @Roles('buyer', 'platform_admin')
  deleteDeliveryTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.terms.deleteDeliveryTerm(id, user);
  }
}
