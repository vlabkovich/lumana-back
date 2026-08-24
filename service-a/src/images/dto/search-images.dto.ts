import { IsIn, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from '@lumana/shared';

export class SearchImagesDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Free-text search across tags (uses Mongo text index)' })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ enum: ['photo', 'illustration', 'vector'] })
  @IsOptional()
  @IsIn(['photo', 'illustration', 'vector'])
  type?: string;

  @ApiPropertyOptional({ enum: ['views', 'downloads', 'likes'], default: 'views' })
  @IsOptional()
  @IsIn(['views', 'downloads', 'likes'])
  sortBy: 'views' | 'downloads' | 'likes' = 'views';
}
