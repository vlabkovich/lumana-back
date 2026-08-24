import { Injectable } from '@nestjs/common';
import type { Filter } from 'mongodb';
import { MongoConnection, buildPaginationMeta, type PaginatedResult } from '@lumana/shared';
import type { ImageDocument } from './image.schema.ts';
import type { SearchImagesDto } from './dto/search-images.dto.ts';

@Injectable()
export class ImagesService {
  constructor(private readonly mongo: MongoConnection) {}

  /**
   * Efficient search + pagination:
   *  - text search uses the "text_tags" index created during ingestion
   *  - type filter uses "idx_type"
   *  - sort uses one of the pre-built single-field indexes (views/downloads/likes)
   *  - pagination uses skip/limit with a bounded page size (max 100, enforced in DTO)
   *    and a parallel countDocuments (Promise.all) to avoid sequential round-trips
   */
  async search(dto: SearchImagesDto): Promise<PaginatedResult<ImageDocument>> {
    const collection = this.mongo.getDb().collection<ImageDocument>('images');

    const filter: Filter<ImageDocument> = {};
    if (dto.q) {
      filter.$text = { $search: dto.q };
    }
    if (dto.type) {
      filter.type = dto.type;
    }

    const skip = (dto.page - 1) * dto.limit;
    const sortDirection = dto.sortOrder === 'asc' ? 1 : -1;

    const [items, total] = await Promise.all([
      collection
        .find(filter)
        .sort({ [dto.sortBy]: sortDirection })
        .skip(skip)
        .limit(dto.limit)
        .toArray(),
      collection.countDocuments(filter),
    ]);

    return {
      items,
      meta: buildPaginationMeta(total, dto.page, dto.limit),
    };
  }
}
