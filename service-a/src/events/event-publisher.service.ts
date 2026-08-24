import { Global, Inject, Injectable, Logger, Module } from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS_EVENTS_CHANNEL, RedisTimeSeriesService, type EventType, type ServiceEvent } from '@lumana/shared';

/**
 * Publishes every notable API action in Service A to:
 *  1) a Redis Pub/Sub channel, consumed by Service B (inter-service messaging)
 *  2) RedisTimeSeries, as an incrementing counter per event type (for later charting)
 */
@Injectable()
export class EventPublisherService {
  private readonly logger = new Logger(EventPublisherService.name);

  constructor(
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
    private readonly timeSeries: RedisTimeSeriesService,
  ) {}

  async publish<T extends Record<string, unknown>>(type: EventType, payload: T): Promise<void> {
    const event: ServiceEvent<T> = {
      type,
      service: 'service-a',
      timestamp: new Date().toISOString(),
      payload,
    };

    await Promise.all([
      this.redis.publish(REDIS_EVENTS_CHANNEL, JSON.stringify(event)),
      this.timeSeries.incrementEventCounter(type),
    ]);

    this.logger.log(`Published event "${type}" to channel "${REDIS_EVENTS_CHANNEL}"`);
  }
}

@Global()
@Module({
  providers: [EventPublisherService],
  exports: [EventPublisherService],
})
export class EventsSharedModule {}
