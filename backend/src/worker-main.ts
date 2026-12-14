import './load-env';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { createServer } from 'node:http';

// Shared entrypoint for all background workers. PMS_ROLE=worker makes
// AppModule load queue processor modules; add new queues there.
process.env.PMS_ROLE = 'worker';

void import('./app.module.js').then(async ({ AppModule }) => {
  const app = await NestFactory.createApplicationContext(AppModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  const health = createServer((request, response) => {
    response.statusCode = request.url === '/healthz' ? 200 : 404;
    response.end(request.url === '/healthz' ? 'ok' : 'not found');
  });
  const healthPort = Number(
    process.env.WORKER_PORT ??
      (process.env.NODE_ENV === 'production' ? process.env.PORT : undefined) ??
      8080,
  );
  health.listen(healthPort, '0.0.0.0');
  const stop = () => {
    health.close();
    void app.close();
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
});
