import { Global, Module, type OnModuleDestroy } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongoConnection, createRedisClient, RedisTimeSeriesService, validateEnv } from '@lumana/shared';
import { PixabayModule } from './pixabay/pixabay.module';
import { IngestionModule } from './ingestion/ingestion.module';
import { ImagesModule } from './images/images.module';
import { EventsSharedModule } from './events/event-publisher.service';

const mongoConnection = new MongoConnection(process.env.MONGO_URI ?? 'mongodb://localhost:27017/lumana');
const redisClient = createRedisClient({
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
});

/**
 * CoreModule is @Global so MongoConnection / Redis client / RedisTimeSeriesService
 * are available everywhere without every feature module re-declaring providers
 * (which would otherwise create duplicate connections).
 */
@Global()
@Module({
  providers: [
    { provide: MongoConnection, useValue: mongoConnection },
    { provide: 'REDIS_CLIENT', useValue: redisClient },
    {
      provide: RedisTimeSeriesService,
      useFactory: () => new RedisTimeSeriesService(redisClient),
    },
  ],
  exports: [MongoConnection, 'REDIS_CLIENT', RedisTimeSeriesService],
})
class CoreModule implements OnModuleDestroy {
  constructor(private readonly mongo: MongoConnection) {
    void this.mongo.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.mongo.disconnect();
    await redisClient.quit();
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    CoreModule,
    EventsSharedModule,
    PixabayModule,
    IngestionModule,
    ImagesModule,
  ],
})
export class AppModule {}
