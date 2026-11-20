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
import { RunInvoiceMatchDto } from './dto/run-invoice-match.dto';
import { InvoiceMatchingService } from './invoice-matching.service';

@ApiTags('supplier-invoices')
@ApiBearerAuth()
@Controller('supplier-invoices')
export class InvoiceMatchingController {
  constructor(private readonly matching: InvoiceMatchingService) {}

  @Post(':id/match-runs')
  @Roles('buyer', 'platform_admin')
  run(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RunInvoiceMatchDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.matching.run(id, dto, user);
  }

  @Get(':id/match-runs')
  @Roles('buyer', 'platform_admin')
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.matching.listForInvoice(id, user);
  }
}
