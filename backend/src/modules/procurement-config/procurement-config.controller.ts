import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { PatchProcurementConfigDto } from './dto/patch-procurement-config.dto';
import { ProcurementConfigService } from './procurement-config.service';

@ApiTags('procurement-config')
@ApiBearerAuth()
@Controller('procurement-config')
export class ProcurementConfigController {
  constructor(private readonly config: ProcurementConfigService) {}

  @Get()
  @Roles('buyer', 'platform_admin')
  get(@CurrentUser() user: RequestUser) {
    return this.config.getMine(user);
  }

  @Patch()
  @Roles('buyer', 'platform_admin')
  patch(
    @Body() dto: PatchProcurementConfigDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.config.patchMine(dto, user);
  }
}
