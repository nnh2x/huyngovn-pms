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
import { SupplierPortalRoles } from '../../common/decorators/supplier-portal-roles.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { CreateTeamMemberDto } from './dto/create-team-member.dto';
import { UpdateTeamRoleDto } from './dto/update-team-role.dto';
import { SupplierPortalService } from './supplier-portal.service';

@ApiTags('supplier-portal')
@ApiBearerAuth()
@Controller('supplier-portal')
export class SupplierPortalController {
  constructor(private readonly portal: SupplierPortalService) {}

  @Get('team')
  @Roles('supplier', 'platform_admin')
  listTeam(@CurrentUser() user: RequestUser) {
    return this.portal.listTeam(user);
  }

  @Post('team')
  @Roles('supplier', 'platform_admin')
  @SupplierPortalRoles('admin')
  createTeamMember(
    @Body() dto: CreateTeamMemberDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.portal.createTeamMember(dto, user);
  }

  @Patch('team/:userId/role')
  @Roles('supplier', 'platform_admin')
  @SupplierPortalRoles('admin')
  updateRole(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateTeamRoleDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.portal.updateTeamRole(userId, dto.portalRole, user);
  }

  @Patch('team/:userId/status')
  @Roles('supplier', 'platform_admin')
  @SupplierPortalRoles('admin')
  setStatus(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body('status') status: 'active' | 'inactive',
    @CurrentUser() user: RequestUser,
  ) {
    return this.portal.setTeamMemberStatus(userId, status, user);
  }
}
