import ExcelJS from 'exceljs';
import type { PixabayHit } from '@lumana/shared';

/**
 * Streams rows out of an .xlsx file using ExcelJS's streaming reader,
 * mapping each row back into the PixabayHit shape.
 */
export async function* parseExcelFile(filePath: string): AsyncGenerator<PixabayHit> {
  const workbookReader = new ExcelJS.stream.xlsx.WorkbookReader(filePath, {});

  for await (const worksheetReader of workbookReader) {
    let headers: string[] = [];
    let isFirstRow = true;

    for await (const row of worksheetReader) {
      const values = (row.values as unknown[]).slice(1);

      if (isFirstRow) {
        headers = values.map((v) => String(v));
        isFirstRow = false;
        continue;
      }

      const record: Record<string, unknown> = {};
      headers.forEach((header, idx) => {
        record[header] = values[idx];
      });

      yield record as unknown as PixabayHit;
    }
  }
}
