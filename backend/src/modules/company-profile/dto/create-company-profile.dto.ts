import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';

export class CreateCompanyProfileDto {
  @ApiPropertyOptional({ description: 'Set by platform_admin only' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiProperty()
  @IsString()
  @Length(1, 255)
  legalName!: string;

  @ApiProperty()
  @IsString()
  @Length(1, 64)
  taxId!: string;

  @ApiProperty()
  @IsString()
  @Length(1, 255)
  legalAddressLine1!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 255)
  legalAddressLine2?: string;

  @ApiProperty()
  @IsString()
  @Length(1, 128)
  legalCity!: string;

  @ApiPropertyOptional({ default: 'VN' })
  @IsOptional()
  @Matches(/^[A-Z]{2}$/)
  legalCountry?: string;

  @ApiPropertyOptional({ default: 'vi-VN' })
  @IsOptional()
  @IsString()
  @Length(2, 16)
  locale?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  logoDocumentId?: string;
}