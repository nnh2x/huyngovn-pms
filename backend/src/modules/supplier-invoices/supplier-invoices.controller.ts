import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { CreatePaymentRequestDto } from '../payment-requests/dto/create-payment-request.dto';
import { PaymentRequestsService } from '../payment-requests/payment-requests.service';
import { SubmitSupplierInvoiceDto } from './dto/create-supplier-invoice.dto';
import { ListSupplierInvoicesQueryDto } from './dto/list-supplier-invoices-query.dto';
import { SupplierInvoicesService } from './supplier-invoices.service';

@ApiTags('supplier-invoices')
@ApiBearerAuth()
@Controller('supplier-invoices')
export class SupplierInvoicesController {
  constructor(
    private readonly invoices: SupplierInvoicesService,
    private readonly paymentRequests: PaymentRequestsService,
  ) {}

  @Get()
  @Roles('buyer', 'platform_admin')
  list(
    @Query() query: ListSupplierInvoicesQueryDto,
    @CurrentUser() user: RequestUser,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    return this.invoices.list(user, page, limit, query.search);
  }

  @Get(':id')
  @Roles('buyer', 'platform_admin', 'supplier')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.invoices.get(id, user);
  }

  @Post(':id/payment-requests')
  @Roles('buyer', 'platform_admin')
  createPayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreatePaymentRequestDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.paymentRequests.createForInvoice(id, dto, user);
  }

  @Get(':id/payment-requests')
  @Roles('buyer', 'platform_admin')
  listPayments(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.paymentRequests.listForInvoice(id, user);
  }

  @Post(':id/submit')
  @Roles('supplier')
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitSupplierInvoiceDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.invoices.submit(id, dto, user);
  }
}
