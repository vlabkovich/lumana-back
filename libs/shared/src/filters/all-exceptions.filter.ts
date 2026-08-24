import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

/**
 * Distinguishes operational errors (HttpException, expected failures)
 * from programmer errors (unexpected exceptions) and always returns
 * a consistent JSON error shape without leaking internals in production.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const isOperational = exception instanceof HttpException;
    const status = isOperational
      ? (exception as HttpException).getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const message = isOperational
      ? (exception as HttpException).getResponse()
      : 'Internal server error';

    if (!isOperational) {
      const err = exception as Error;
      this.logger.error(`Unhandled exception: ${err?.message}`, err?.stack);
    } else {
      this.logger.warn(`Operational error [${status}]: ${JSON.stringify(message)}`);
    }

    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: ctx.getRequest().url,
      message,
    });
  }
}
