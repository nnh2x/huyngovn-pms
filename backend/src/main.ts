import './load-env';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { QUEUE_NAMES } from './infrastructure/queue/queue-names';
import { logQueueEvents } from './infrastructure/queue/log-queue-events';
import type { AppConfiguration } from './config/configuration';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));

  const config = app.get(ConfigService<AppConfiguration, true>);
  const port = config.get('port', { infer: true });
  const apiPrefix = config.get('apiPrefix', { infer: true });
  const apiVersion = config.get('apiVersion', { infer: true });
  const corsOrigins = config.get('corsOrigins', { infer: true });

  app.setGlobalPrefix(apiPrefix);
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: apiVersion,
  });
  app.enableCors({ origin: corsOrigins, credentials: true });
  if (config.get('trustProxy', { infer: true })) {
    // Behind Cloud Run/Render: derive req.ip from X-Forwarded-For.
    (
      app.getHttpAdapter().getInstance() as {
        set: (key: string, value: unknown) => void;
      }
    ).set('trust proxy', 1);
  }
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swagger = new DocumentBuilder()
    .setTitle('PMS API')
    .setDescription('Purchasing Management System — project PMS')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swagger);
  SwaggerModule.setup(`${apiPrefix}/docs`, app, document);

  // console.log the api prefix
  console.log(`API prefix: ${apiPrefix}`);
  // console.log the swagger setup
  console.log(`Swagger setup: ${`http://localhost:${port}/${apiPrefix}/docs`}`);

  // console.log(info queue): log lifecycle events for every registered queue.
  for (const queueName of Object.values(QUEUE_NAMES)) {
    logQueueEvents(queueName);
    console.log(`Queue: ${queueName}`);
  }

  // Cloud Run / Render inject PORT and expect binding on 0.0.0.0.
  await app.listen(port, '0.0.0.0');
}
void bootstrap();
