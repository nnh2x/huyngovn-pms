import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class InviteSupplierDto {
  @ApiPropertyOptional({ example: '0123456789' })
  @ValidateIf((o: InviteSupplierDto) => !o.supplierTenantId)
  @IsString()
  @Length(1, 64)
  supplierTaxId?: string;

  @ApiPropertyOptional()
  @ValidateIf((o: InviteSupplierDto) => !o.supplierTaxId)
  @IsUUID()
  supplierTenantId?: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['electronics', 'logistics'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(32)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  categories?: string[];
}
