import { Controller, Delete, Get, Query, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { S3ObjectStorage } from '../../infrastructure/storage/s3-object-storage.service';

@ApiTags('storage')
@ApiBearerAuth()
@Controller('storage')
export class StorageController {
  constructor(private readonly storage: S3ObjectStorage) {}

  @Get('bucket')
  @Roles('buyer', 'platform_admin')
  list(@Query('prefix') prefix?: string, @Query('token') token?: string) {
    return this.storage.list(prefix?.trim(), token?.trim());
  }

  @Delete('bucket/object')
  @Roles('buyer', 'platform_admin')
  removeObject(@Query('key') key: string) {
    return this.storage.removeObject(key ?? '');
  }

  @Delete('bucket/folder')
  @Roles('buyer', 'platform_admin')
  removeFolder(@Query('prefix') prefix: string) {
    return this.storage.removePrefix(prefix ?? '');
  }

  @Get('bucket/object')
  @Roles('buyer', 'platform_admin')
  async object(@Query('key') key: string) {
    const file = await this.storage.readObject(key ?? '');
    const filename = file.filename.replace(/["\r\n]/g, '');
    return new StreamableFile(file.body, {
      type: file.contentType,
      disposition: `${file.inline ? 'inline' : 'attachment'}; filename="${filename}"`,
    });
  }
}
