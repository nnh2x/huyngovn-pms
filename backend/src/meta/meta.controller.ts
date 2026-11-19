import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('meta')
@Controller()
export class MetaController {
  @Get()
  @ApiOkResponse({ description: 'API metadata' })
  getMeta() {
    return {
      product: 'pms',
      name: 'Purchasing Management System',
      version: '0.1.0',
    };
  }
}
