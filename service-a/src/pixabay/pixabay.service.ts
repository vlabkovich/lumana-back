import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import ExcelJS from 'exceljs';
import type { PixabayHit, PixabaySearchResponse } from '@lumana/shared';
import { FILE_FORMATS, type FileFormat } from '@lumana/shared';

const PIXABAY_MAX_PER_PAGE = 200;
const DATA_DIR = path.resolve(process.cwd(), 'data');

export interface FetchResult {
  filePath: string;
  totalFetched: number;
  format: FileFormat;
}

@Injectable()
export class PixabayService {
  private readonly logger = new Logger(PixabayService.name);
  private readonly apiKey = process.env.PIXABAY_API_KEY ?? '';
  private readonly baseUrl = process.env.PIXABAY_BASE_URL ?? 'https://pixabay.com/api/';

  /**
   * Fetches up to `totalResults` hits from Pixabay by paginating with per_page=200
   * (Pixabay's max), running requests sequentially to respect the 100 req/60s rate limit,
   * then streams the aggregated result to disk as JSON or Excel — entirely in code,
   * no manual download step.
   */
  async fetchAndSave(query: string, totalResults: number, format: FileFormat): Promise<FetchResult> {
    if (!this.apiKey) {
      throw new ServiceUnavailableException('PIXABAY_API_KEY is not configured');
    }

    await mkdir(DATA_DIR, { recursive: true });

    const perPage = Math.min(PIXABAY_MAX_PER_PAGE, totalResults);
    const pagesNeeded = Math.ceil(totalResults / perPage);
    const hits: PixabayHit[] = [];

    for (let page = 1; page <= pagesNeeded && hits.length < totalResults; page += 1) {
      const remaining = totalResults - hits.length;
      const pageSize = Math.min(perPage, remaining);
      const url = new URL(this.baseUrl);
      url.searchParams.set('key', this.apiKey);
      url.searchParams.set('q', query);
      url.searchParams.set('page', String(page));
      url.searchParams.set('per_page', String(pageSize));
      url.searchParams.set('safesearch', 'true');

      const response = await fetch(url.toString());
      if (!response.ok) {
        if (response.status === 429) {
          this.logger.warn('Pixabay rate limit hit, backing off 2s');
          await new Promise((resolve) => setTimeout(resolve, 2000));
          page -= 1;
          continue;
        }
        throw new ServiceUnavailableException(`Pixabay API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as PixabaySearchResponse;
      hits.push(...data.hits);

      if (data.hits.length === 0) break;
    }

    const timestamp = Date.now();
    const filePath =
      format === FILE_FORMATS.EXCEL
        ? path.join(DATA_DIR, `pixabay-${query}-${timestamp}.xlsx`)
        : path.join(DATA_DIR, `pixabay-${query}-${timestamp}.json`);

    if (format === FILE_FORMATS.EXCEL) {
      await this.writeExcel(filePath, hits);
    } else {
      await this.writeJson(filePath, hits);
    }

    this.logger.log(`Saved ${hits.length} Pixabay hits to ${filePath}`);
    return { filePath, totalFetched: hits.length, format };
  }

  private async writeJson(filePath: string, hits: PixabayHit[]): Promise<void> {
    return new Promise((resolve, reject) => {
      const stream = createWriteStream(filePath, { encoding: 'utf-8' });
      stream.on('error', reject);
      stream.on('finish', resolve);

      stream.write('[');
      hits.forEach((hit, index) => {
        stream.write(JSON.stringify(hit));
        if (index < hits.length - 1) stream.write(',');
      });
      stream.write(']');
      stream.end();
    });
  }

  private async writeExcel(filePath: string, hits: PixabayHit[]): Promise<void> {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('pixabay_hits');

    sheet.columns = [
      { header: 'id', key: 'id', width: 12 },
      { header: 'pageURL', key: 'pageURL', width: 40 },
      { header: 'type', key: 'type', width: 12 },
      { header: 'tags', key: 'tags', width: 30 },
      { header: 'previewURL', key: 'previewURL', width: 40 },
      { header: 'webformatURL', key: 'webformatURL', width: 40 },
      { header: 'largeImageURL', key: 'largeImageURL', width: 40 },
      { header: 'views', key: 'views', width: 12 },
      { header: 'downloads', key: 'downloads', width: 12 },
      { header: 'likes', key: 'likes', width: 10 },
      { header: 'comments', key: 'comments', width: 10 },
      { header: 'user_id', key: 'user_id', width: 12 },
      { header: 'user', key: 'user', width: 20 },
      { header: 'userImageURL', key: 'userImageURL', width: 40 },
    ];

    for (const hit of hits) {
      sheet.addRow(hit);
    }

    await workbook.xlsx.writeFile(filePath);
  }
}
