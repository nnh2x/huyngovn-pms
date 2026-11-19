import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Length } from 'class-validator';

export class CreateDeliveryLocationDto {
  @ApiProperty({ example: 'WH-HN-01' })
  @IsString()
  @Length(1, 64)
  code!: string;

  @ApiProperty({ example: 'Hanoi main warehouse' })
  @IsString()
  @Length(1, 255)
  name!: string;

  @ApiProperty()
  @IsString()
  @Length(1, 255)
  addressLine1!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 255)
  addressLine2?: string;

  @ApiProperty()
  @IsString()
  @Length(1, 128)
  city!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 32)
  postalCode?: string;

  @ApiPropertyOptional({ default: 'VN' })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 255)
  receivingContactName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 64)
  receivingContactPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  receivingContactEmail?: string;
}
