import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  UseGuards,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import {
  buildLoginRequestContext,
  type LoginRequestContext,
} from '../../common/http/client-ip';
import type { AppConfiguration } from '../../config/configuration';
import { RequestPmsTrialDto } from './dto/request-pms-trial.dto';
import { PmsTrialService } from './pms-trial.service';

@ApiTags('pms-trial')
@UseGuards(ThrottlerGuard)
@Controller({ path: 'pms', version: VERSION_NEUTRAL })
export class PmsTrialController {
  constructor(
    private readonly trials: PmsTrialService,
    private readonly config: ConfigService<AppConfiguration, true>,
  ) {}

  private loginContext(req: Request): LoginRequestContext {
    return buildLoginRequestContext(req, {
      trustProxy: this.config.get('trustProxy', { infer: true }),
    });
  }

  @Public()
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post('trial')
  @HttpCode(200)
  @ApiOkResponse({
    description:
      'Accepts a portfolio demo request. Credentials are emailed; never returned in JSON.',
  })
  requestTrial(@Body() dto: RequestPmsTrialDto, @Req() req: Request) {
    return this.trials.requestTrial(dto, this.loginContext(req));
  }
}
