import { Module } from '@nestjs/common';
import { LogsService } from './logs.service.js';
import { LogsController } from './logs.controller.js';
import { LogsListener } from './logs.listener';

@Module({
  providers: [LogsService, LogsListener],
  controllers: [LogsController],
  exports: [LogsService],
})
export class LogsModule {}
