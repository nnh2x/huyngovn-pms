import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { ListNotificationInboxQueryDto } from './dto/list-notification-inbox-query.dto';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('inbox')
  @Roles('buyer', 'platform_admin', 'supplier')
  listInbox(
    @CurrentUser() user: RequestUser,
    @Query() query: ListNotificationInboxQueryDto,
  ) {
    return this.notifications.listInbox(user, query);
  }

  @Get('inbox/unread-count')
  @Roles('buyer', 'platform_admin', 'supplier')
  countUnread(@CurrentUser() user: RequestUser) {
    return this.notifications.countUnread(user);
  }

  @Post('inbox/read-all')
  @Roles('buyer', 'platform_admin', 'supplier')
  markAllRead(@CurrentUser() user: RequestUser) {
    return this.notifications.markAllRead(user);
  }

  @Patch('inbox/:id/read')
  @Roles('buyer', 'platform_admin', 'supplier')
  markRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.notifications.markRead(user, id);
  }

  @Post('process-outbox')
  @Roles('buyer', 'platform_admin')
  processOutbox(@CurrentUser() user: RequestUser) {
    return this.notifications.processOutboxBatch(user, 50);
  }
}
