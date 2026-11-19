import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  ValidateNested,
} from 'class-validator';

export class SupplierContactDto {
  @ApiProperty()
  @IsString()
  @Length(1, 255)
  name!: string;

  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 32)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  isPrimary?: boolean;
}

export class SupplierBankDto {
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
}

export class RegisterSupplierDto {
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
  @Length(1, 512)
  legalAddress!: string;

  @ApiPropertyOptional({ type: [SupplierContactDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupplierContactDto)
  contacts?: SupplierContactDto[];

  @ApiPropertyOptional({ type: [SupplierBankDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupplierBankDto)
  bankAccounts?: SupplierBankDto[];

  @ApiPropertyOptional({
    description: 'Stored document IDs (tenant-scoped uploads)',
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  documentIds?: string[];
}
