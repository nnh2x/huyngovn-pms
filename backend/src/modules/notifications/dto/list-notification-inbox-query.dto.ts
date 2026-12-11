import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ListNotificationInboxQueryDto extends PaginationQueryDto {
  // @IsOptional()
  // @IsString()
  // @MaxLength(200)
  // search?: string;
}