import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateCompanyProfileDto } from './create-company-profile.dto';

export class UpdateCompanyProfileDto extends PartialType(
  OmitType(CreateCompanyProfileDto, ['tenantId'] as const),
) {}
