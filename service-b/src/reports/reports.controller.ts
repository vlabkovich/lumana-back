import { Controller, Query, Res } from '@nestjs/common';
import { Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsDateString } from 'class-validator';
import type { Response } from 'express';
import { createReadStream } from 'node:fs';
import { ReportsService } from './reports.service.js';

class ReportQueryDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}

const DEFAULT_LOOKBACK_MS = 24 * 60 * 60 * 1000;

@ApiTags('reports')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('activity.pdf')
  @ApiOperation({ summary: 'Generate and download a PDF report with charts from RedisTimeSeries event data' })
  async activityReport(@Query() query: ReportQueryDto, @Res() res: Response): Promise<void> {
    const toMs = query.to ? new Date(query.to).getTime() : Date.now();
    const fromMs = query.from ? new Date(query.from).getTime() : toMs - DEFAULT_LOOKBACK_MS;

    const filePath = await this.reportsService.generateActivityReport({ fromMs, toMs });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="activity-report.pdf"');

    const stream = createReadStream(filePath);
    stream.on('error', (err) => {
      res.status(500).end(`Failed to stream report: ${err.message}`);
    });
    stream.pipe(res);
  }
}
