import { Logger } from '@nestjs/common';
import { MongoClient, type Db, type MongoClientOptions } from 'mongodb';

const logger = new Logger('MongoProvider');

/**
 * Thin wrapper around the official MongoDB driver.
 * Kept as a plain class (not a NestJS-coupled provider) so it can be reused
 * from both services via a simple factory in each AppModule.
 */
export class MongoConnection {
  private client: MongoClient | null = null;
  private db: Db | null = null;

  // `options` is optional (no default `{}`) because MongoClientOptions is a large
  // interface and TS structurally rejects `{}` as a stand-in for it under `strict`.
  // Falling back to `undefined` and spreading it below avoids that mismatch entirely.
  constructor(
    private readonly uri: string,
    private readonly dbNameFallback = 'lumana',
    private readonly options?: MongoClientOptions,
  ) {}

  async connect(): Promise<Db> {
    if (this.db) return this.db;

    this.client = new MongoClient(this.uri, {
      maxPoolSize: 20,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 10_000,
      ...this.options,
    });

    this.client.on('serverHeartbeatFailed', (event) => {
      logger.warn(`Mongo heartbeat failed: ${JSON.stringify(event)}`);
    });

    await this.client.connect();
    this.db = this.client.db(this.dbNameFromUriOr(this.dbNameFallback));
    logger.log(`Connected to MongoDB database "${this.db.databaseName}"`);
    return this.db;
  }

  getDb(): Db {
    if (!this.db) {
      throw new Error('MongoConnection.connect() must be called before getDb()');
    }
    return this.db;
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.close();
      logger.log('MongoDB connection closed gracefully');
      this.client = null;
      this.db = null;
    }
  }

  private dbNameFromUriOr(fallback: string): string {
    try {
      const url = new URL(this.uri);
      const pathname = url.pathname.replace(/^\//, '');
      return pathname || fallback;
    } catch {
      return fallback;
    }
  }
}