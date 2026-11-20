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
import { InviteSourcingSuppliersDto } from './dto/invite-sourcing-suppliers.dto';
import { SourcingEventInvitationsService } from './sourcing-event-invitations.service';

@ApiTags('sourcing-event-invitations')
@ApiBearerAuth()
@Controller()
export class SourcingEventInvitationsController {
  constructor(private readonly invitations: SourcingEventInvitationsService) {}

  @Post('sourcing-events/:id/supplier-invitations')
  @Roles('buyer', 'platform_admin')
  invite(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InviteSourcingSuppliersDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.invitations.invite(id, dto, user);
  }

  @Get('sourcing-events/:id/supplier-invitations')
  @Roles('buyer', 'platform_admin')
  listForEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.invitations.listForEvent(id, user);
  }

  @Get('sourcing-event-invitations/inbox')
  @Roles('supplier')
  inbox(@CurrentUser() user: RequestUser) {
    return this.invitations.supplierInbox(user);
  }

  @Get('sourcing-event-invitations/:id/quote-form')
  @Roles('supplier')
  quoteForm(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.invitations.quoteFormContext(id, user);
  }

  @Post('sourcing-event-invitations/:id/accept')
  @Roles('supplier')
  accept(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.invitations.respond(id, 'accepted', user);
  }

  @Post('sourcing-event-invitations/:id/decline')
  @Roles('supplier')
  decline(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.invitations.respond(id, 'declined', user);
  }
}
