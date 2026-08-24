import { Logger } from '@nestjs/common';
import Redis, { type RedisOptions } from 'ioredis';

const logger = new Logger('RedisProvider');

export interface RedisConnectionConfig {
  host: string;
  port: number;
  options?: RedisOptions;
}

/**
 * Creates a resilient ioredis client with sane retry/backoff defaults.
 * Used both for plain caching/pubsub and as the backing client for
 * RedisTimeSeriesService (RedisTimeSeries commands are sent via `call`).
 */
export function createRedisClient(config: RedisConnectionConfig): Redis {
  const client = new Redis({
    host: config.host,
    port: config.port,
    maxRetriesPerRequest: 3,
    retryStrategy: (attempt) => Math.min(attempt * 200, 2000),
    reconnectOnError: (err) => {
      logger.warn(`Redis reconnectOnError: ${err.message}`);
      return true;
    },
    ...config.options,
  });

  client.on('connect', () => logger.log(`Redis connected (${config.host}:${config.port})`));
  client.on('error', (err) => logger.error(`Redis client error: ${err.message}`, err.stack));
  client.on('close', () => logger.warn('Redis connection closed'));

  return client;
}
