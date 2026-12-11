import { NestFactory } from '@nestjs/core';
import { createServer } from 'node:http';

process.env.PMS_ROLE = 'worker';

void import('./app.module.js').then(async ({ AppModule }) => {
  const app = await NestFactory.createApplicationContext(AppModule, {
    bufferLogs: true,
  });
  const health = createServer((request, response) => {
    response.statusCode = request.url === '/healthz' ? 200 : 404;
    response.end(request.url === '/healthz' ? 'ok' : 'not found');
  });
  health.listen(Number(process.env.PORT ?? 8080), '0.0.0.0');
  const stop = () => {
    health.close();
    void app.close();
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
});
