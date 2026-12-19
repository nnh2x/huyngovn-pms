import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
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
