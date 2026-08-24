import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { EVENT_TYPES } from '@lumana/shared';
import { PixabayService } from './pixabay.service';
import { FetchImagesDto } from './dto/fetch-images.dto.js';
import { EventPublisherService } from '../events/event-publisher.service';

@ApiTags('pixabay')
@Controller('pixabay')
export class PixabayController {
  constructor(
    private readonly pixabayService: PixabayService,
    private readonly eventPublisher: EventPublisherService,
  ) {}

  @Post('fetch')
  @ApiOperation({ summary: 'Fetch large dataset from Pixabay and persist it to a file (JSON/Excel)' })
  @ApiResponse({ status: 201, description: 'File written to disk, ready for ingestion' })
  async fetch(@Body() dto: FetchImagesDto) {
    const result = await this.pixabayService.fetchAndSave(dto.query, dto.totalResults, dto.format);

    await this.eventPublisher.publish(EVENT_TYPES.IMAGES_FETCHED, {
      query: dto.query,
      totalFetched: result.totalFetched,
      format: result.format,
      filePath: result.filePath,
    });

    return result;
  }
}
