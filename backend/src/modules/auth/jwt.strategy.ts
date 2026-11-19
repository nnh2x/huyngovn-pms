import { Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AppConfiguration } from '../../config/configuration';
import type { JwtPayload } from './auth.types';

export type RequestUser = JwtPayload;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @Optional() config?: ConfigService<AppConfiguration, true>,
  ) {
    const secret =
      config?.get('auth.accessSecret', { infer: true }) ??
      process.env.JWT_ACCESS_SECRET ??
      (process.env.NODE_ENV === 'test'
        ? 'test-access-secret-min-32-chars-long!!'
        : undefined);
    if (!secret) {
      throw new Error('JWT access secret is not configured');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  validate(payload: JwtPayload): RequestUser {
    if (!payload?.sub || !payload.role) {
      throw new UnauthorizedException();
    }
    return payload;
  }
}