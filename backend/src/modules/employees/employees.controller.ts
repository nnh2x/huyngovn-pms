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
import { CreateDelegationDto } from './dto/create-delegation.dto';
import { CreateDirectoryUserDto } from './dto/create-directory-user.dto';
import { UpdateDelegationDto } from './dto/update-delegation.dto';
import { UpsertEmployeeProfileDto } from './dto/upsert-employee-profile.dto';
import { EmployeesService } from './employees.service';

@ApiTags('employees')
@ApiBearerAuth()
@Controller('employees')
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get('profiles')
  @Roles('platform_admin', 'buyer')
  listProfiles(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
    @Query('search') search?: string,
  ) {
    return this.employees.listProfiles(
      user,
      isPaginatedQuery(query) ? query : undefined,
      search,
    );
  }

  @Get('directory-users')
  @Roles('platform_admin', 'buyer')
  listDirectoryUsers(@CurrentUser() user: RequestUser) {
    return this.employees.listDirectoryUsers(user);
  }

  @Post('directory-users')
  @Roles('platform_admin', 'buyer')
  createDirectoryUser(
    @Body() dto: CreateDirectoryUserDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.employees.createDirectoryUser(dto, user);
  }

  @Post('profiles')
  @Roles('platform_admin', 'buyer')
  upsertProfile(
    @Body() dto: UpsertEmployeeProfileDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.employees.upsertProfile(dto, user);
  }

  @Patch('users/:id/account-status/:status')
  @Roles('platform_admin', 'buyer')
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('status') status: 'active' | 'inactive',
    @CurrentUser() user: RequestUser,
  ) {
    return this.employees.setAccountStatus(id, status, user);
  }

  @Get('delegations')
  @Roles('platform_admin', 'buyer')
  listDelegations(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
    @Query('search') search?: string,
  ) {
    return this.employees.listDelegations(
      user,
      isPaginatedQuery(query) ? query : undefined,
      search,
    );
  }

  @Patch('delegations/:id')
  @Roles('platform_admin', 'buyer')
  updateDelegation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDelegationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.employees.updateDelegation(id, dto, user);
  }

  @Delete('delegations/:id')
  @Roles('platform_admin', 'buyer')
  deleteDelegation(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.employees.deleteDelegation(id, user);
  }

  @Post('delegations')
  @Roles('platform_admin', 'buyer')
  createDelegation(
    @Body() dto: CreateDelegationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.employees.createDelegation(dto, user);
  }
}
