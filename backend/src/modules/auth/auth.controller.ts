import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { AllowPasswordChange } from '../../common/decorators/allow-password-change.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { TestPasswordResetDto } from './dto/test-password-reset.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import type { RequestUser } from './jwt.strategy';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Public()
  @Post('supplier/login')
  loginSupplier(@Body() dto: LoginDto) {
    return this.auth.loginSupplier(dto);
  }

  @Public()
  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Public()
  @Post('logout')
  @ApiOkResponse({ description: 'Revokes refresh session' })
  async logout(@Body() dto: RefreshDto): Promise<{ ok: true }> {
    await this.auth.logout(dto.refreshToken);
    return { ok: true };
  }

  @Public()
  @Post('test/reset-password')
  @ApiOkResponse({ description: 'Resets a password in test environment only' })
  async resetPasswordForTest(
    @Body() dto: TestPasswordResetDto,
  ): Promise<{ ok: true }> {
    await this.auth.resetPasswordForTest(dto.email, dto.password);
    return { ok: true };
  }

  @Post('change-password')
  @AllowPasswordChange()
  changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.auth.changePassword(dto, user);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOkResponse({ description: 'Current JWT subject' })
  me(@CurrentUser() user: RequestUser) {
    return user;
  }

  @Get('admin/ping')
  @ApiBearerAuth()
  @Roles('platform_admin')
  @ApiOkResponse({ description: '403 unless platform_admin' })
  adminPing() {
    return { ok: true, scope: 'platform_admin' };
  }

  @Get('buyer/ping')
  @ApiBearerAuth()
  @Roles('buyer')
  buyerPing(@CurrentUser() user: RequestUser) {
    return { ok: true, tenantId: user.tenantId };
  }
}
