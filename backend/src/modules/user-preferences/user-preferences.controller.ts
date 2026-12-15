import { Body, Controller, Delete, Get, Param, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { UpsertUserPreferenceDto } from './dto/upsert-user-preference.dto';
import { UserPreferencesService } from './user-preferences.service';

@ApiTags('user-preferences')
@ApiBearerAuth()
@Controller('user-preferences')
export class UserPreferencesController {
  constructor(private readonly service: UserPreferencesService) {}

  @Get(':key')
  @Roles('buyer', 'supplier', 'platform_admin')
  get(@Param('key') key: string, @CurrentUser() user: RequestUser) {
    return this.service.get(key, user);
  }

  @Put(':key')
  @Roles('buyer', 'supplier', 'platform_admin')
  upsert(
    @Param('key') key: string,
    @Body() dto: UpsertUserPreferenceDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.upsert(key, dto, user);
  }

  @Delete(':key')
  @Roles('buyer', 'supplier', 'platform_admin')
  remove(@Param('key') key: string, @CurrentUser() user: RequestUser) {
    return this.service.remove(key, user);
  }
}
