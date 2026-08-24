import { Module } from '@nestjs/common';
import { PixabayService } from './pixabay.service';
import { PixabayController } from './pixabay.controller.js';

@Module({
  providers: [PixabayService],
  controllers: [PixabayController],
  exports: [PixabayService],
})
export class PixabayModule {}
