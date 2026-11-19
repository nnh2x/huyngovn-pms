import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AppConfiguration } from '../../config/configuration';
import type { JwtPayload } from './auth.types';

export type RequestUser = JwtPayload;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService<AppConfiguration, true>) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get('auth.accessSecret', { infer: true }),
    });
  }

  validate(payload: JwtPayload): RequestUser {
    if (!payload?.sub || !payload.role) {
      throw new UnauthorizedException();
    }
    return payload;
  }
}