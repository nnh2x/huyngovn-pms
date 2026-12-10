import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Length } from 'class-validator';

export class UpsertEmployeeProfileDto {
  @ApiProperty()
  @IsUUID()
  userId!: string;

  @ApiPropertyOptional({
    description:
      'Omit to auto-generate from the tenant employee sequence (NV-000001, ...)',
  })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  employeeCode?: string;

  @ApiProperty()
  @IsString()
  @Length(1, 255)
  fullName!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 128)
  jobTitle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  reportsToUserId?: string;
}
