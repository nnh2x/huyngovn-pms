import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Length } from 'class-validator';

export class CreateItemCategoryDto {
  @ApiProperty({ example: 'RAW-001' })
  @IsString()
  @Length(1, 64)
  code!: string;

  @ApiProperty({ example: 'Raw materials' })
  @IsString()
  @Length(1, 255)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentId?: string;
}
