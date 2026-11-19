import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';

export class UpsertBankAccountDto {
  @ApiProperty()
  @IsString()
  @Length(1, 128)
  bankName!: string;

  @ApiProperty()
  @IsString()
  @Length(1, 64)
  accountNumber!: string;

  @ApiProperty()
  @IsString()
  @Length(1, 255)
  accountName!: string;

  @ApiPropertyOptional({ default: 'VND' })
  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}
