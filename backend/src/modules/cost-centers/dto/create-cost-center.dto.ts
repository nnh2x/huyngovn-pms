import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Length } from 'class-validator';

export class CreateCostCenterDto {
  @ApiProperty({ example: 'CC-HQ' })
  @IsString()
  @Length(1, 64)
  code!: string;

  @ApiProperty({ example: 'Headquarters' })
  @IsString()
  @Length(1, 255)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentId?: string;
}
