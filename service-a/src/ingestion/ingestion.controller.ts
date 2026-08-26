import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { diskStorage } from 'multer';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { EVENT_TYPES } from '@lumana/shared';
import { IngestionService } from './ingestion.service';
import { EventPublisherService } from '../events/event-publisher.service';
import { UploadFileDto } from './dto/upload-file.dto';

const UPLOAD_DIR = path.resolve(process.cwd(), 'data', 'uploads');

mkdirSync(UPLOAD_DIR, { recursive: true });

@ApiTags('ingestion')
@Controller('ingestion')
export class IngestionController {
  constructor(
    private readonly ingestionService: IngestionService,
    private readonly eventPublisher: EventPublisherService,
  ) {}

  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    type: UploadFileDto,
    required: true,
  })
  @ApiOperation({
    summary: 'Upload a JSON/Excel file and stream-insert its contents into MongoDB',
  })
  @ApiResponse({
    status: 201,
    description: 'Ingestion statistics',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: UPLOAD_DIR,
        filename: (_req, file, callback) => {
          callback(null, `${Date.now()}-${file.originalname}`);
        },
      }),
      limits: {
        fileSize: 200 * 1024 * 1024,
      },
    }),
  )
  async upload(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file provided under field "file"');
    }

    await this.eventPublisher.publish(EVENT_TYPES.FILE_UPLOADED, {
      fileName: file.originalname,
      sizeBytes: file.size,
    });

    const stats = await this.ingestionService.ingestFile(file.path);

    await this.eventPublisher.publish(EVENT_TYPES.IMAGES_INGESTED, {
      fileName: file.originalname,
      ...stats,
    });

    return stats;
  }
}