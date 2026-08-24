import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import path from 'node:path';
import { Transform, type TransformCallback } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import type { Collection } from 'mongodb';
import { MongoConnection, type PixabayHit } from '@lumana/shared';
import { parseJsonFile } from './parsers/json-stream.parser';
import { parseExcelFile } from './parsers/excel-stream.parser';

export interface IngestionResult {
  inserted: number;
  skipped: number;
  errors: number;
  durationMs: number;
}

const BATCH_SIZE = 500;

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(private readonly mongo: MongoConnection) {}

  /**
   * Robust ingestion pipeline:
   *   file -> async generator parser -> batching transform -> bulk upsert into Mongo
   * Errors on individual documents are captured (not thrown) so one bad row
   * doesn't abort the whole ingestion; they are counted and logged with context.
   */
  async ingestFile(filePath: string): Promise<IngestionResult> {
    const ext = path.extname(filePath).toLowerCase();
    if (!['.json', '.xlsx'].includes(ext)) {
      throw new BadRequestException(`Unsupported file extension "${ext}". Expected .json or .xlsx`);
    }

    const collection = this.mongo.getDb().collection<PixabayHit>('images');
    await this.ensureIndexes(collection);

    const start = Date.now();
    const stats: IngestionResult = { inserted: 0, skipped: 0, errors: 0, durationMs: 0 };

    const sourceGenerator = ext === '.xlsx' ? parseExcelFile(filePath) : parseJsonFile(filePath);
    const sourceStream = Readable.from(sourceGenerator, { objectMode: true });

    const batcher = this.createBatchingTransform(BATCH_SIZE);
    const writer = this.createMongoBulkWriteStream(collection, stats);

    await pipeline(sourceStream, batcher, writer);

    stats.durationMs = Date.now() - start;
    this.logger.log(
      `Ingestion complete: inserted=${stats.inserted} skipped=${stats.skipped} errors=${stats.errors} in ${stats.durationMs}ms`,
    );
    return stats;
  }

  private async ensureIndexes(collection: Collection<PixabayHit>): Promise<void> {
    await Promise.all([
      collection.createIndex({ id: 1 }, { unique: true, name: 'uniq_pixabay_id' }),
      collection.createIndex({ tags: 'text' }, { name: 'text_tags' }),
      collection.createIndex({ type: 1 }, { name: 'idx_type' }),
      collection.createIndex({ views: -1 }, { name: 'idx_views_desc' }),
    ]);
  }

  private createBatchingTransform(batchSize: number): Transform {
    let buffer: PixabayHit[] = [];

    return new Transform({
      objectMode: true,
      transform(chunk: PixabayHit, _enc: BufferEncoding, callback: TransformCallback) {
        buffer.push(chunk);
        if (buffer.length >= batchSize) {
          this.push(buffer);
          buffer = [];
        }
        callback();
      },
      flush(callback: TransformCallback) {
        if (buffer.length > 0) this.push(buffer);
        callback();
      },
    });
  }

  private createMongoBulkWriteStream(collection: Collection<PixabayHit>, stats: IngestionResult): Transform {
    const logger = this.logger;

    return new Transform({
      objectMode: true,
      async transform(batch: PixabayHit[], _enc: BufferEncoding, callback: TransformCallback) {
        try {
          const operations = batch
            .filter((doc) => doc && typeof doc.id !== 'undefined')
            .map((doc) => ({
              updateOne: {
                filter: { id: doc.id },
                update: { $set: doc },
                upsert: true,
              },
            }));

          if (operations.length === 0) {
            stats.skipped += batch.length;
            callback();
            return;
          }

          const result = await collection.bulkWrite(operations, { ordered: false });
          stats.inserted += (result.upsertedCount ?? 0) + (result.modifiedCount ?? 0);
          stats.skipped += batch.length - operations.length;
          callback();
        } catch (err) {
          const error = err as Error;
          logger.error(`Batch write failed: ${error.message}`, error.stack);
          stats.errors += batch.length;
          callback();
        }
      },
    });
  }
}
