import {
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfiguration } from '../../config/configuration';

type TurnstileVerifyResponse = {
  success: boolean;
  'error-codes'?: string[];
  challenge_ts?: string;
  hostname?: string;
  action?: string;
  cdata?: string;
};

@Injectable()
export class TurnstileService {
  private readonly logger = new Logger(TurnstileService.name);

  constructor(private readonly config: ConfigService<AppConfiguration, true>) {}

  async verify(token: string, remoteIp?: string | null): Promise<void> {
    const secret = this.config.get('pmsDemo.turnstileSecretKey', {
      infer: true,
    });
    const skip = this.config.get('pmsDemo.turnstileSkip', { infer: true });
    const nodeEnv = this.config.get('nodeEnv', { infer: true });

    if (!token?.trim()) {
      throw new ForbiddenException('Turnstile verification failed');
    }

    // Local/test convenience only — never skip in production.
    if (skip && nodeEnv !== 'production') {
      this.logger.warn('Turnstile verification skipped (TURNSTILE_SKIP=true)');
      return;
    }

    if (!secret) {
      if (nodeEnv === 'test') {
        this.logger.warn('Turnstile secret missing in test — treating as ok');
        return;
      }
      this.logger.error('TURNSTILE_SECRET_KEY is not configured');
      throw new ServiceUnavailableException(
        'Demo trial is temporarily unavailable',
      );
    }

    const body = new URLSearchParams();
    body.set('secret', secret);
    body.set('response', token.trim());
    if (remoteIp) body.set('remoteip', remoteIp);

    let payload: TurnstileVerifyResponse;
    try {
      const response = await fetch(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body,
        },
      );
      payload = (await response.json()) as TurnstileVerifyResponse;
    } catch (error) {
      this.logger.error(
        `Turnstile siteverify network error: ${(error as Error).message}`,
      );
      throw new ServiceUnavailableException(
        'Demo trial is temporarily unavailable',
      );
    }

    if (!payload.success) {
      this.logger.warn(
        `Turnstile failed: ${(payload['error-codes'] ?? []).join(',') || 'unknown'}`,
      );
      throw new ForbiddenException('Turnstile verification failed');
    }
  }
}
