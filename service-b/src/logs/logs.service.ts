import { Injectable, Logger } from '@nestjs/common';
import type { Filter } from 'mongodb';
import { MongoConnection, buildPaginationMeta, type PaginatedResult, type ServiceEvent } from '@lumana/shared';
import type { LogDocument } from './log.schema.ts';
import type { QueryLogsDto } from './dto/query-logs.dto.ts';

@Injectable()
export class LogsService {
  private readonly logger = new Logger(LogsService.name);

  constructor(private readonly mongo: MongoConnection) {}

  async ensureIndexes(): Promise<void> {
    const collection = this.mongo.getDb().collection<LogDocument>('logs');
    await Promise.all([
      collection.createIndex({ type: 1 }, { name: 'idx_type' }),
      collection.createIndex({ timestamp: -1 }, { name: 'idx_timestamp_desc' }),
    ]);
  }

  async recordEvent(event: ServiceEvent): Promise<void> {
    const collection = this.mongo.getDb().collection<LogDocument>('logs');
    const doc: LogDocument = {
      type: event.type,
      service: event.service,
      timestamp: new Date(event.timestamp),
      payload: event.payload,
      receivedAt: new Date(),
    };

    try {
      await collection.insertOne(doc);
    } catch (err) {
      const error = err as Error;
      this.logger.error(`Failed to persist log for event "${event.type}": ${error.message}`, error.stack);
      throw error;
    }
  }

  async query(dto: QueryLogsDto): Promise<PaginatedResult<LogDocument>> {
    const collection = this.mongo.getDb().collection<LogDocument>('logs');

    const filter: Filter<LogDocument> = {};
    if (dto.type) filter.type = dto.type as LogDocument['type'];
    if (dto.from || dto.to) {
      filter.timestamp = {};
      if (dto.from) filter.timestamp.$gte = new Date(dto.from);
      if (dto.to) filter.timestamp.$lte = new Date(dto.to);
    }

    const skip = (dto.page - 1) * dto.limit;
    const sortDirection = dto.sortOrder === 'asc' ? 1 : -1;

    const [items, total] = await Promise.all([
      collection
        .find(filter)
        .sort({ timestamp: sortDirection })
        .skip(skip)
        .limit(dto.limit)
        .toArray(),
      collection.countDocuments(filter),
    ]);

    return { items, meta: buildPaginationMeta(total, dto.page, dto.limit) };
  }
}
