import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../../common/decorators/roles.decorator';
import { CurrentUser } from '../../auth/current-user.decorator';
import type { RequestUser } from '../../auth/jwt.strategy';
import { FmcgAiService } from './fmcg-ai.service';
import { FmcgDatasetApplierService } from './fmcg-dataset-applier.service';
import { validateFmcgDataset } from './fmcg-dataset.validator';
import { ApplyFmcgDatasetBodyDto } from './dto/apply-fmcg-dataset.dto';
import { GenerateFmcgDatasetDto } from './dto/generate-fmcg-dataset.dto';
import { BadRequestException, ForbiddenException } from '@nestjs/common';

@ApiTags('ai')
@ApiBearerAuth()
@Controller('ai/fmcg')
export class FmcgAiController {
  constructor(
    private readonly fmcgAi: FmcgAiService,
    private readonly applier: FmcgDatasetApplierService,
  ) {}

  @Post('dataset/generate')
  @HttpCode(200)
  @Roles('buyer', 'platform_admin')
  async generate(@Body() body: GenerateFmcgDatasetDto) {
    const dataset = await this.fmcgAi.generateDataset({
      itemCount: body.itemCount ?? 12,
      hint: body.hint,
    });
    return { dataset };
  }

  @Post('dataset/apply')
  @HttpCode(201)
  @Roles('buyer', 'platform_admin')
  async apply(
    @Body() body: ApplyFmcgDatasetBodyDto,
    @CurrentUser() user: RequestUser,
  ) {
    const tenantId = this.resolveTenantId(user, body.tenantId);
    let dataset = body.dataset ? validateFmcgDataset(body.dataset) : null;
    if (!dataset) {
      if (!body.generate && !process.env.AI_API_KEY?.trim()) {
        throw new BadRequestException(
          'Provide dataset or enable generate with AI_API_KEY',
        );
      }
      dataset = await this.fmcgAi.generateDataset({
        itemCount: body.generate?.itemCount ?? 12,
        hint: body.generate?.hint,
      });
    }
    const summary = await this.applier.apply(tenantId, dataset, user.sub);
    return { dataset, summary };
  }

  private resolveTenantId(user: RequestUser, requested?: string): string {
    if (user.role === 'platform_admin') {
      if (!requested) {
        throw new ForbiddenException('tenantId is required for platform_admin');
      }
      return requested;
    }
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    if (requested && requested !== user.tenantId) {
      throw new ForbiddenException('Cross-tenant access denied');
    }
    return user.tenantId;
  }
}
