import { Test, TestingModule } from '@nestjs/testing';
import { MetaController } from './meta.controller';

describe('MetaController', () => {
  let controller: MetaController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MetaController],
    }).compile();
    controller = module.get(MetaController);
  });

  it('returns product metadata', () => {
    expect(controller.getMeta()).toMatchObject({
      product: 'pms',
      version: '0.1.0',
    });
  });
});
