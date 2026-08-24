import type PDFKit from 'pdfkit';

export interface ChartSeriesPoint {
  label: string;
  value: number;
}

/**
 * Draws a simple, dependency-free bar chart directly onto a PDFKit document
 * using vector primitives (rect/text). Avoids pulling in a canvas/chart
 * rendering library — PDFKit's own drawing API is sufficient and keeps the
 * dependency surface small, per the "no unnecessary libraries" guideline.
 */
export function drawBarChart(
  doc: PDFKit.PDFDocument,
  data: ChartSeriesPoint[],
  options: { x: number; y: number; width: number; height: number; title: string },
): void {
  const { x, y, width, height, title } = options;
  const maxValue = Math.max(1, ...data.map((d) => d.value));
  const barGap = 12;
  const barWidth = data.length > 0 ? (width - barGap * (data.length - 1)) / data.length : width;
  const chartBottom = y + height;

  doc.fontSize(13).fillColor('#1f2937').text(title, x, y - 22, { width });

  doc
    .moveTo(x, chartBottom)
    .lineTo(x + width, chartBottom)
    .strokeColor('#9ca3af')
    .lineWidth(1)
    .stroke();

  data.forEach((point, index) => {
    const barHeight = (point.value / maxValue) * (height - 20);
    const barX = x + index * (barWidth + barGap);
    const barY = chartBottom - barHeight;

    doc.rect(barX, barY, barWidth, barHeight).fill('#2563eb');

    doc
      .fontSize(8)
      .fillColor('#111827')
      .text(String(point.value), barX, barY - 12, { width: barWidth, align: 'center' });

    doc
      .fontSize(8)
      .fillColor('#374151')
      .text(point.label, barX, chartBottom + 4, { width: barWidth, align: 'center' });
  });
}

/**
 * Simple line chart, used for time-series trend visualization (e.g. events over time).
 */
export function drawLineChart(
  doc: PDFKit.PDFDocument,
  data: ChartSeriesPoint[],
  options: { x: number; y: number; width: number; height: number; title: string },
): void {
  const { x, y, width, height, title } = options;
  const maxValue = Math.max(1, ...data.map((d) => d.value));
  const chartBottom = y + height;
  const stepX = data.length > 1 ? width / (data.length - 1) : width;

  doc.fontSize(13).fillColor('#1f2937').text(title, x, y - 22, { width });

  doc
    .moveTo(x, chartBottom)
    .lineTo(x + width, chartBottom)
    .strokeColor('#9ca3af')
    .lineWidth(1)
    .stroke();

  if (data.length === 0) {
    doc.fontSize(9).fillColor('#6b7280').text('No data for this period', x, y + height / 2, { width, align: 'center' });
    return;
  }

  const points = data.map((point, index) => ({
    x: x + index * stepX,
    y: chartBottom - (point.value / maxValue) * (height - 20),
  }));

  doc.strokeColor('#16a34a').lineWidth(2);
  doc.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach((p) => doc.lineTo(p.x, p.y));
  doc.stroke();

  points.forEach((p, index) => {
    doc.circle(p.x, p.y, 2.5).fill('#16a34a');
    if (index % Math.ceil(points.length / 8 || 1) === 0) {
      doc
        .fontSize(7)
        .fillColor('#374151')
        .text(data[index].label, p.x - 15, chartBottom + 4, { width: 30, align: 'center' });
    }
  });
}
