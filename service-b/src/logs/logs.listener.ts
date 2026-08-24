import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS_EVENTS_CHANNEL, type ServiceEvent } from '@lumana/shared';
import { LogsService } from './logs.service';

/**
 * Subscribes to the Redis Pub/Sub channel published by Service A.
 * This is the inter-service messaging transporter for this task: Redis Pub/Sub.
 * Malformed messages are logged and skipped rather than crashing the listener.
 */
@Injectable()
export class LogsListener implements OnModuleInit {
  private readonly logger = new Logger(LogsListener.name);

  constructor(
    @Inject('REDIS_SUBSCRIBER') private readonly subscriber: Redis,
    private readonly logsService: LogsService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.logger.log('Creating logs indexes...');
    await this.logsService.ensureIndexes();
    this.logger.log('Logs indexes are ready');

    this.logger.log(`Subscribing to Redis channel "${REDIS_EVENTS_CHANNEL}"...`);
    await this.subscriber.subscribe(REDIS_EVENTS_CHANNEL);

    this.subscriber.on('message', (channel: string, message: string) => {
      if (channel !== REDIS_EVENTS_CHANNEL) return;
      void this.handleMessage(message);
    });

    this.logger.log(`Subscribed to Redis channel "${REDIS_EVENTS_CHANNEL}"`);
  }

  private async handleMessage(message: string): Promise<void> {
    try {
      const event = JSON.parse(message) as ServiceEvent;
      await this.logsService.recordEvent(event);
      this.logger.log(`Persisted event "${event.type}" from ${event.service}`);
    } catch (err) {
      const error = err as Error;
      this.logger.error(`Failed to process incoming event message: ${error.message}`, error.stack);
    }
  }
}