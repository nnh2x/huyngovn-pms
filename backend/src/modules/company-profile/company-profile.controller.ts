import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { CompanyProfileService } from './company-profile.service';
import { CreateCompanyProfileDto } from './dto/create-company-profile.dto';
import { UpdateCompanyProfileDto } from './dto/update-company-profile.dto';
import { UpsertBankAccountDto } from './dto/upsert-bank-account.dto';

@ApiTags('company-profile')
@ApiBearerAuth()
@Controller('company-profile')
export class CompanyProfileController {
  constructor(private readonly profiles: CompanyProfileService) {}

  @Post()
  @Roles('platform_admin', 'buyer')
  create(
    @Body() dto: CreateCompanyProfileDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.profiles.create(dto, user);
  }

  @Get('me')
  @Roles('platform_admin', 'buyer', 'supplier')
  @ApiOkResponse({ description: 'Profile for current tenant' })
  getMine(@CurrentUser() user: RequestUser) {
    return this.profiles.getMine(user);
  }

  @Get('by-tenant/:tenantId')
  @Roles('platform_admin', 'buyer', 'supplier')
  getByTenant(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.profiles.getByTenant(tenantId, user);
  }

  @Patch(':id')
  @Roles('platform_admin', 'buyer')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompanyProfileDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.profiles.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('platform_admin', 'buyer')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.profiles.softDelete(id, user);
  }

  @Post(':id/bank-accounts')
  @Roles('platform_admin', 'buyer')
  addBank(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpsertBankAccountDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.profiles.addBankAccount(id, dto, user);
  }

  @Delete(':id/bank-accounts/:accountId')
  @Roles('platform_admin', 'buyer')
  removeBank(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.profiles.removeBankAccount(id, accountId, user);
  }
}
