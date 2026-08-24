import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ValidationPipe, Logger } from '@nestjs/common';
import { AllExceptionsFilter, LoggingInterceptor } from '@lumana/shared';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const logger = new Logger('ServiceB-Bootstrap');

  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new LoggingInterceptor());

  const config = new DocumentBuilder()
    .setTitle('Service B - Event Logs & Reporting')
    .setDescription('Subscribes to Service A events, stores logs, exposes query API and PDF report generation')
    .setVersion('1.0')
    .addTag('logs')
    .addTag('reports')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = Number(process.env.SERVICE_B_HTTP_PORT ?? 3002);

  process.on('unhandledRejection', (reason) => {
    logger.error(`Unhandled Rejection: ${reason}`);
  });
  process.on('uncaughtException', (err) => {
    logger.error(`Uncaught Exception: ${err.message}`, err.stack);
    process.exit(1);
  });

  const shutdown = async (signal: string) => {
    logger.warn(`Received ${signal}, shutting down gracefully...`);
    await app.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  await app.listen(port, '0.0.0.0');
  logger.log(`Service B listening on port ${port}. Swagger at /docs`);
}

void bootstrap().catch((error: unknown) => {
  const logger = new Logger('ServiceB-Bootstrap');
  const err = error instanceof Error ? error : new Error(String(error));
  logger.error(`Bootstrap failed: ${err.message}`, err.stack);
  process.exitCode = 1;
});