import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { EVENT_TYPES } from '@lumana/shared';
import { ImagesService } from './images.service.js';
import { SearchImagesDto } from './dto/search-images.dto';
import { EventPublisherService } from '../events/event-publisher.service';

@ApiTags('images')
@Controller('images')
export class ImagesController {
  constructor(
    private readonly imagesService: ImagesService,
    private readonly eventPublisher: EventPublisherService,
  ) {}

  @Get('search')
  @ApiOperation({ summary: 'Search ingested images with filters, indexed sort, and pagination' })
  async search(@Query() dto: SearchImagesDto) {
    const result = await this.imagesService.search(dto);

    await this.eventPublisher.publish(EVENT_TYPES.SEARCH_EXECUTED, {
      query: dto.q ?? null,
      type: dto.type ?? null,
      page: dto.page,
      limit: dto.limit,
      totalResults: result.meta.total,
    });

    return result;
  }
}
