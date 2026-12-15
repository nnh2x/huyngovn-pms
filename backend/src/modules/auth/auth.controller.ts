import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { AllowPasswordChange } from '../../common/decorators/allow-password-change.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  buildLoginRequestContext,
  type LoginRequestContext,
} from '../../common/http/client-ip';
import type { AppConfiguration } from '../../config/configuration';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { TestPasswordResetDto } from './dto/test-password-reset.dto';
import { UnlockLoginDto } from './dto/unlock-login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import type { RequestUser } from './jwt.strategy';

@ApiTags('auth')
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<AppConfiguration, true>,
  ) {}

  private loginContext(req: Request): LoginRequestContext {
    return buildLoginRequestContext(req, {
      trustProxy: this.config.get('trustProxy', { infer: true }),
    });
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
  @Post('register')
  register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.auth.register(dto, this.loginContext(req));
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.auth.login(dto, this.loginContext(req));
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('supplier/login')
  loginSupplier(@Body() dto: LoginDto, @Req() req: Request) {
    return this.auth.loginSupplier(dto, this.loginContext(req));
  }

  @Public()
  @Post('refresh')
  refresh(@Body() dto: RefreshDto, @Req() req: Request) {
    return this.auth.refresh(dto.refreshToken, this.loginContext(req));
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
    @Req() req: Request,
  ) {
    return this.auth.changePassword(dto, user, this.loginContext(req));
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOkResponse({ description: 'Current JWT subject' })
  me(@CurrentUser() user: RequestUser) {
    return this.auth.getCurrentUser(user.sub);
  }

  @Get('admin/login-lockouts')
  @ApiBearerAuth()
  @Roles('buyer', 'platform_admin')
  @ApiOkResponse({
    description: 'Accounts currently locked out by failed sign-ins',
  })
  listLoginLockouts(@CurrentUser() user: RequestUser) {
    return this.auth.getLoginLockouts(user);
  }

  @Post('admin/unlock-login')
  @ApiBearerAuth()
  @Roles('buyer', 'platform_admin')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOkResponse({
    description: 'Clears the failed-attempt lockout for one email',
  })
  unlockLogin(
    @Body() dto: UnlockLoginDto,
    @CurrentUser() user: RequestUser,
    @Req() req: Request,
  ) {
    return this.auth.unlockLogin(user, dto.email, this.loginContext(req));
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
