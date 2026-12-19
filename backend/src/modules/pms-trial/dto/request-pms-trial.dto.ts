import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class RequestPmsTrialDto {
  @ApiProperty({ example: 'user@gmail.com' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @ApiPropertyOptional({ example: 'PMS', default: 'PMS' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  project?: string;

  @ApiPropertyOptional({ example: 'portfolio', default: 'portfolio' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  source?: string;

  @ApiPropertyOptional({ enum: ['vi', 'en'], default: 'en' })
  @IsOptional()
  @IsIn(['vi', 'en'])
  locale?: 'vi' | 'en';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  customerName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  companyName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  contactName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @ApiPropertyOptional({ default: 'VN' })
  @IsOptional()
  @IsString()
  @MaxLength(2)
  country?: string;

  @ApiPropertyOptional({ default: 'VND' })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['FMCG'],
    description: 'Industry codes. Defaults to FMCG when omitted.',
  })
  @IsOptional()
  @IsArray()
  @IsIn(
    [
      'FMCG',
      'INDUSTRIAL_SUPPLIES',
      'EQUIPMENT',
      'OFFICE_SUPPLIES',
      'IT_EQUIPMENT',
      'CONSTRUCTION',
      'OTHER',
    ],
    { each: true },
  )
  industries?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  industryOther?: string;

  @ApiPropertyOptional({ enum: ['small', 'medium', 'large', 'enterprise'] })
  @IsOptional()
  @IsIn(['small', 'medium', 'large', 'enterprise'])
  companySize?: 'small' | 'medium' | 'large' | 'enterprise';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  businessDescription?: string;

  @ApiPropertyOptional({
    enum: ['light', 'standard', 'enterprise'],
    default: 'light',
  })
  @IsOptional()
  @IsIn(['light', 'standard', 'enterprise'])
  dataVolume?: 'light' | 'standard' | 'enterprise';

  @ApiPropertyOptional({ default: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3)
  historicalYears?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  annualBudget?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  additionalInstructions?: string;

  @ApiPropertyOptional({
    description:
      'Cloudflare Turnstile token from the portfolio widget (or use cf-turnstile-response)',
    name: 'cfTurnstileToken',
  })
  @ValidateIf((o: RequestPmsTrialDto) => !o['cf-turnstile-response'])
  @IsString()
  @Length(1, 2048)
  cfTurnstileToken?: string;

  /** Alias some Turnstile widgets put in the form body. */
  @ApiPropertyOptional({ name: 'cf-turnstile-response' })
  @ValidateIf((o: RequestPmsTrialDto) => !o.cfTurnstileToken)
  @IsString()
  @Length(1, 2048)
  'cf-turnstile-response'?: string;
}
