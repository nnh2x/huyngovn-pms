import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Min,
  ValidateNested,
} from 'class-validator';
import { TermResponseDto } from '../../procurement-terms/dto/procurement-terms.dto';
import { CreateSupplierQuotationLineDto } from './create-supplier-quotation.dto';

export class UpdateSupplierQuotationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  validityDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  leadTimeDays?: number;

  @ApiPropertyOptional({ type: [CreateSupplierQuotationLineDto] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateSupplierQuotationLineDto)
  lines?: CreateSupplierQuotationLineDto[];

  @ApiPropertyOptional({ type: TermResponseDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => TermResponseDto)
  paymentTermsResponse?: TermResponseDto;

  @ApiPropertyOptional({ type: TermResponseDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => TermResponseDto)
  deliveryTermsResponse?: TermResponseDto;
}
