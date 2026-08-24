import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import type Redis from 'ioredis';

export interface TsRange {
  from: number | '-';
  to: number | '+';
  aggregation?: {
    type: 'avg' | 'sum' | 'min' | 'max' | 'count';
    timeBucketMs: number;
  };
}

/**
 * Wrapper around RedisTimeSeries (RedisTimeSeries module, part of Redis Stack).
 * Uses raw `call()` since ioredis has no first-class TS.* command builder.
 * All API actions/events from Service A are recorded here as counters,
 * one series per (action) label, e.g. "events:fetch", "events:upload", "events:search".
 */
@Injectable()
export class RedisTimeSeriesService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisTimeSeriesService.name);
  private readonly knownKeys = new Set<string>();

  constructor(private readonly redis: Redis) {}

  async ensureSeries(key: string, labels: Record<string, string> = {}): Promise<void> {
    if (this.knownKeys.has(key)) return;

    const labelArgs = Object.entries(labels).flatMap(([k, v]) => [k, v]);
    try {
      await this.redis.call(
        'TS.CREATE',
        key,
        'RETENTION',
        '0',
        'DUPLICATE_POLICY',
        'SUM',
        ...(labelArgs.length ? ['LABELS', ...labelArgs] : []),
      );
      this.logger.log(`Created RedisTimeSeries key "${key}"`);
    } catch (err) {
      const message = (err as Error).message ?? '';
      if (!message.includes('already exists')) {
        this.logger.error(`Failed to create TS key "${key}": ${message}`);
        throw err;
      }
    } finally {
      this.knownKeys.add(key);
    }
  }

  async add(key: string, value: number, timestamp: number | '*' = '*', labels?: Record<string, string>): Promise<void> {
    await this.ensureSeries(key, labels);
    await this.redis.call('TS.ADD', key, String(timestamp), String(value));
  }

  async incrementEventCounter(eventType: string, timestampMs = Date.now()): Promise<void> {
    const key = `events:${eventType}`;
    await this.add(key, 1, timestampMs, { type: eventType });
  }

  async range(key: string, range: TsRange): Promise<Array<[number, string]>> {
    const args: (string | number)[] = ['TS.RANGE', key, String(range.from), String(range.to)];
    if (range.aggregation) {
      args.push('AGGREGATION', range.aggregation.type, String(range.aggregation.timeBucketMs));
    }
    const result = (await this.redis.call(...(args as [string, ...string[]]))) as Array<[number, string]>;
    return result ?? [];
  }

  async mrange(filter: string, range: TsRange): Promise<unknown> {
    const args: (string | number)[] = ['TS.MRANGE', String(range.from), String(range.to)];
    if (range.aggregation) {
      args.push('AGGREGATION', range.aggregation.type, String(range.aggregation.timeBucketMs));
    }
    args.push('FILTER', filter);
    return this.redis.call(...(args as [string, ...string[]]));
  }

  async onModuleDestroy(): Promise<void> {
    this.knownKeys.clear();
  }
}
