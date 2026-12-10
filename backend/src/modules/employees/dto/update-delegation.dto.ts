import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';

export class UpdateDelegationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  delegatorUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  delegateUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601()
  startsAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601()
  endsAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 64)
  scope?: string;
}
