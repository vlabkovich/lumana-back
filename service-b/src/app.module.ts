import { Global, Logger, Module, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongoConnection, createRedisClient, RedisTimeSeriesService, validateEnv } from '@lumana/shared';
import { LogsModule } from './logs/logs.module';
import { ReportsModule } from './reports/reports.module';

const logger = new Logger('ServiceB-CoreModule');
const mongoConnection = new MongoConnection(process.env.MONGO_URI ?? 'mongodb://localhost:27017/lumana');

const redisSubscriber = createRedisClient({
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
});
const redisCommandClient = createRedisClient({
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
});

@Global()
@Module({
  providers: [
    { provide: MongoConnection, useValue: mongoConnection },
    { provide: 'REDIS_SUBSCRIBER', useValue: redisSubscriber },
    { provide: 'REDIS_CLIENT', useValue: redisCommandClient },
    {
      provide: RedisTimeSeriesService,
      useFactory: () => new RedisTimeSeriesService(redisCommandClient),
    },
  ],
  exports: [MongoConnection, 'REDIS_SUBSCRIBER', 'REDIS_CLIENT', RedisTimeSeriesService],
})
class CoreModule implements OnModuleInit, OnModuleDestroy {
  async onModuleInit(): Promise<void> {
    logger.log('Connecting to MongoDB...');
    await mongoConnection.connect();
    logger.log('MongoDB connection is ready');
  }

  async onModuleDestroy(): Promise<void> {
    logger.log('Closing MongoDB and Redis connections...');
    await mongoConnection.disconnect();
    await Promise.all([redisSubscriber.quit(), redisCommandClient.quit()]);
    logger.log('MongoDB and Redis connections closed');
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    CoreModule,
    LogsModule,
    ReportsModule,
  ],
})
export class AppModule {}