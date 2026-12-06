import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';

export class CreateDirectoryEntryDto {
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

  @ApiProperty()
  @IsString()
  @Length(1, 255)
  contactName!: string;

  @ApiProperty()
  @IsEmail()
  contactEmail!: string;

  @ApiProperty()
  @IsString()
  @Length(1, 32)
  contactPhone!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 128)
  bankName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 64)
  bankAccountNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 255)
  bankAccountName?: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: 32 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(32)
  @IsUUID('4', { each: true })
  categories!: string[];
}
