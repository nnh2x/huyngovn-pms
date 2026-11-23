import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AppConfiguration } from '../../config/configuration';
import type { JwtPayload } from './auth.types';
import { AuthService } from './auth.service';

export type RequestUser = JwtPayload;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService<AppConfiguration, true>,
    private readonly auth: AuthService,
  ) {
    const secret = config.get('auth.accessSecret', { infer: true });
    if (Buffer.byteLength(secret) < 32) {
      throw new Error(
        'JWT access secret must be configured with at least 32 bytes',
      );
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: JwtPayload): Promise<RequestUser> {
    if (!payload?.sub) {
      throw new UnauthorizedException();
    }
    const user = await this.auth.loadActiveUser(payload.sub);
    return this.auth.buildPayload(user);
  }
}
