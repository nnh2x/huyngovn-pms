import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { BuyerQuotationDecisionDto } from './dto/buyer-quotation-decision.dto';
import { CreateQuotationClarificationDto } from './dto/create-quotation-clarification.dto';
import { CreateSupplierQuotationDto } from './dto/create-supplier-quotation.dto';
import { NegotiateSupplierQuotationDto } from './dto/negotiate-supplier-quotation.dto';
import { RespondNegotiationDto } from './dto/respond-negotiation.dto';
import { SubmitSupplierQuotationDto } from './dto/submit-supplier-quotation.dto';
import { UpdateSupplierQuotationDto } from './dto/update-supplier-quotation.dto';
import { SupplierQuotationsService } from './supplier-quotations.service';

@ApiTags('supplier-quotations')
@ApiBearerAuth()
@Controller('supplier-quotations')
export class SupplierQuotationsController {
  constructor(private readonly service: SupplierQuotationsService) {}

  @Get('mine')
  @Roles('supplier')
  listMine(@CurrentUser() user: RequestUser) {
    return this.service.listMine(user);
  }

  @Get('by-event/:eventId')
  @Roles('buyer', 'platform_admin')
  listByEvent(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.listByEvent(eventId, user);
  }

  @Post(':id/negotiate')
  @Roles('buyer', 'platform_admin')
  negotiate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: NegotiateSupplierQuotationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.negotiate(id, dto, user);
  }

  @Post(':id/negotiation-response')
  @Roles('supplier')
  respondNegotiation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RespondNegotiationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.respondNegotiation(id, dto, user);
  }

  @Post(':id/buyer-decision')
  @Roles('buyer', 'platform_admin')
  buyerDecision(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BuyerQuotationDecisionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.buyerDecision(id, dto, user);
  }

  @Post('on-behalf')
  @Roles('buyer', 'platform_admin')
  createOnBehalf(
    @Body() dto: CreateSupplierQuotationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.createOnBehalf(dto, user);
  }

  @Patch(':id/on-behalf')
  @Roles('buyer', 'platform_admin')
  updateOnBehalf(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSupplierQuotationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.updateOnBehalf(id, dto, user);
  }

  @Post(':id/on-behalf/submit')
  @Roles('buyer', 'platform_admin')
  submitOnBehalf(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitSupplierQuotationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.submitOnBehalf(id, dto, user);
  }

  @Post(':id/on-behalf/negotiation-response')
  @Roles('buyer', 'platform_admin')
  respondNegotiationOnBehalf(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RespondNegotiationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.respondNegotiationOnBehalf(id, dto, user);
  }

  @Post(':id/on-behalf/revise')
  @Roles('buyer', 'platform_admin')
  reviseOnBehalf(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.reviseOnBehalf(id, user);
  }

  @Post()
  @Roles('supplier')
  create(
    @Body() dto: CreateSupplierQuotationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.create(dto, user);
  }

  @Get(':id')
  @Roles('supplier', 'buyer', 'platform_admin')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.get(id, user);
  }

  @Patch(':id')
  @Roles('supplier')
  updateDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSupplierQuotationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.updateDraft(id, dto, user);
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

  @Post(':id/revise')
  @Roles('supplier')
  revise(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.revise(id, user);
  }

  @Post(':id/withdraw')
  @Roles('supplier')
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.withdraw(id, user);
  }

  @Get(':id/versions')
  @Roles('supplier', 'buyer', 'platform_admin')
  listVersions(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.listVersions(id, user);
  }

  @Get(':id/clarifications')
  @Roles('supplier', 'buyer', 'platform_admin')
  listClarifications(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.listClarifications(id, user);
  }

  @Post(':id/clarifications')
  @Roles('supplier', 'buyer', 'platform_admin')
  addClarification(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateQuotationClarificationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.addClarification(id, dto, user);
  }
}
