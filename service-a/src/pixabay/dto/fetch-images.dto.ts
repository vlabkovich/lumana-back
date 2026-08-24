import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { FILE_FORMATS, type FileFormat } from '@lumana/shared';

export class FetchImagesDto {
  @ApiPropertyOptional({ description: 'Search term, e.g. "nature"', default: 'nature' })
  @IsOptional()
  @IsString()
  query: string = 'nature';

  @ApiPropertyOptional({ description: 'Total number of images to fetch across pages', default: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  totalResults: number = 500;

  @ApiPropertyOptional({ enum: Object.values(FILE_FORMATS), default: FILE_FORMATS.JSON })
  @IsOptional()
  @IsIn(Object.values(FILE_FORMATS))
  format: FileFormat = FILE_FORMATS.JSON;
}
