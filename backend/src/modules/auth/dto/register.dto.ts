import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';
import type { UserRole } from '../auth.types';

const ROLES: UserRole[] = ['platform_admin', 'buyer', 'supplier'];

export class RegisterDto {
  @ApiProperty({ example: 'buyer@tenant-a.test' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Str0ng-Passw0rd!' })
  @IsString()
  @Length(10, 128)
  @Matches(/[A-Za-z]/, { message: 'password must contain a letter' })
  @Matches(/[0-9]/, { message: 'password must contain a number' })
  password!: string;

  @ApiProperty({ enum: ROLES, example: 'buyer' })
  @IsIn(ROLES)
  role!: UserRole;

  @ApiPropertyOptional({
    description: 'Required for buyer/supplier; null for platform_admin',
  })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}
