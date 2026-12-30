import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import type { ExportFormat, ExportPayload } from '../report.types';
import { formatDisplayDate } from './reportCalculations';

export function escapeCsvCell(value: string | number): string {
  let str = String(value ?? '');
  // Text starting like a formula would be executed by spreadsheet apps.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(str) && !/^-?\d+(\.\d+)?$/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateCsvBuffer(payload: ExportPayload): Buffer {
  const lines: string[] = [];
  lines.push(escapeCsvCell(`BillSphere - ${payload.title}`));
  lines.push(`${escapeCsvCell('Generated At')},${escapeCsvCell(formatDisplayDate(payload.generatedAt))}`);
  lines.push(`${escapeCsvCell('Date Range')},${escapeCsvCell(payload.dateRangeLabel)}`);
  lines.push(`${escapeCsvCell('Filters')},${escapeCsvCell(payload.filterSummary)}`);
  lines.push('');

  if (payload.summary.length > 0) {
    lines.push(escapeCsvCell('Summary'));
    for (const item of payload.summary) {
      lines.push(`${escapeCsvCell(item.label)},${escapeCsvCell(item.value)}`);
    }
    lines.push('');
  }

  lines.push(payload.columns.map((c) => escapeCsvCell(c.header)).join(','));
  for (const row of payload.rows) {
    lines.push(payload.columns.map((c) => escapeCsvCell(row[c.key] ?? '')).join(','));
  }

  return Buffer.from(lines.join('\r\n'), 'utf8');
}

export async function generateExcelBuffer(payload: ExportPayload): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'BillSphere Billing Engine';
  workbook.created = new Date(payload.generatedAt);

  const sheet = workbook.addWorksheet(payload.title.slice(0, 31), {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const colCount = Math.max(payload.columns.length, 2);

  // Title banner
  const titleRow = sheet.addRow([`BillSphere — ${payload.title}`]);
  sheet.mergeCells(1, 1, 1, colCount);
  titleRow.font = { bold: true, size: 15, color: { argb: 'FFFFFFFF' } };
  titleRow.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  titleRow.height = 30;
  for (let c = 1; c <= colCount; c += 1) {
    titleRow.getCell(c).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A8A' },
    };
  }

  const meta1 = sheet.addRow([`Generated: ${formatDisplayDate(payload.generatedAt)}   |   Range: ${payload.dateRangeLabel}`]);
  sheet.mergeCells(2, 1, 2, colCount);
  meta1.font = { size: 10, color: { argb: 'FF334155' } };

  const meta2 = sheet.addRow([`Filters: ${payload.filterSummary}`]);
  sheet.mergeCells(3, 1, 3, colCount);
  meta2.font = { size: 10, italic: true, color: { argb: 'FF64748B' } };

  sheet.addRow([]);

  // Summary section
  if (payload.summary.length > 0) {
    const sumHeader = sheet.addRow(['Summary Metrics']);
    sumHeader.font = { bold: true, size: 11, color: { argb: 'FF1E3A8A' } };
    for (const item of payload.summary) {
      const r = sheet.addRow([item.label, item.value]);
      r.getCell(1).font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
      r.getCell(2).font = { size: 10, color: { argb: 'FF1E3A8A' } };
    }
    sheet.addRow([]);
  }

  // Table header
  const headerRow = sheet.addRow(payload.columns.map((c) => c.header));
  headerRow.height = 24;
  headerRow.eachCell((cell, colIndex) => {
    const colDef = payload.columns[colIndex - 1];
    cell.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF2563EB' },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: colDef?.align ?? 'left',
    };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF1D4ED8' } },
    };
  });

  // Table rows
  payload.rows.forEach((row, idx) => {
    const r = sheet.addRow(payload.columns.map((c) => row[c.key] ?? ''));
    const isAlt = idx % 2 === 1;
    r.eachCell((cell, colIndex) => {
      const colDef = payload.columns[colIndex - 1];
      cell.font = { size: 10, color: { argb: 'FF0F172A' } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colDef?.align ?? 'left',
        wrapText: false,
      };
      if (isAlt) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF8FAFC' },
        };
      }
      cell.border = {
        bottom: { style: 'hair', color: { argb: 'FFE2E8F0' } },
      };
    });
  });

  // Column widths
  payload.columns.forEach((col, i) => {
    const excelCol = sheet.getColumn(i + 1);
    excelCol.width = col.width ?? Math.max(col.header.length + 4, 16);
  });

  // Unfreeze row 1 if banner is present; freeze table header cleanly
  sheet.views = [{ state: 'frozen', ySplit: headerRow.number }];

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export async function generatePdfBuffer(payload: ExportPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 36,
      bufferPages: true,
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const startX = doc.page.margins.left;

    // Header banner
    doc.rect(startX, 32, pageWidth, 48).fill('#1E3A8A');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(15).text(`BillSphere — ${payload.title}`, startX + 16, 44, {
      width: pageWidth - 32,
    });
    doc.fillColor('#DBEAFE').font('Helvetica').fontSize(9).text(
      `Generated: ${formatDisplayDate(payload.generatedAt)}   |   Range: ${payload.dateRangeLabel}   |   ${payload.filterSummary}`,
      startX + 16,
      64,
      { width: pageWidth - 32 },
    );

    let y = 96;

    // Summary KPI grid
    if (payload.summary.length > 0) {
      const cardsPerRow = Math.min(payload.summary.length, 4);
      const gap = 10;
      const cardWidth = (pageWidth - gap * (cardsPerRow - 1)) / cardsPerRow;
      const cardHeight = 42;

      payload.summary.forEach((item, idx) => {
        const col = idx % cardsPerRow;
        const row = Math.floor(idx / cardsPerRow);
        const cx = startX + col * (cardWidth + gap);
        const cy = y + row * (cardHeight + 8);

        doc.roundedRect(cx, cy, cardWidth, cardHeight, 6).fillAndStroke('#F8FAFC', '#DBEAFE');
        doc.fillColor('#475569').font('Helvetica').fontSize(7.5).text(item.label.toUpperCase(), cx + 10, cy + 8, {
          width: cardWidth - 20,
          ellipsis: true,
        });
        doc.fillColor('#1E3A8A').font('Helvetica-Bold').fontSize(10.5).text(item.value, cx + 10, cy + 21, {
          width: cardWidth - 20,
          ellipsis: true,
        });
      });

      const totalRows = Math.ceil(payload.summary.length / cardsPerRow);
      y += totalRows * (cardHeight + 8) + 14;
    }

    // Compute proportional column widths
    const rawWeights = payload.columns.map((c) => c.width ?? 16);
    const totalWeight = rawWeights.reduce((sum, w) => sum + w, 0) || 1;
    const colWidths = rawWeights.map((w) => (w / totalWeight) * pageWidth);

    const drawTableHeader = (headerY: number) => {
      doc.rect(startX, headerY, pageWidth, 22).fill('#2563EB');
      let cx = startX;
      payload.columns.forEach((col, i) => {
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8).text(col.header, cx + 4, headerY + 7, {
          width: colWidths[i] - 8,
          align: col.align ?? 'left',
          ellipsis: true,
        });
        cx += colWidths[i];
      });
      return headerY + 22;
    };

    y = drawTableHeader(y);

    const rowHeight = 19;
    const bottomLimit = doc.page.height - doc.page.margins.bottom - 20;

    if (payload.rows.length === 0) {
      doc.fillColor('#64748B').font('Helvetica-Oblique').fontSize(9).text(
        'No records matched the selected report filters.',
        startX + 8,
        y + 12,
      );
    } else {
      payload.rows.forEach((row, idx) => {
        if (y + rowHeight > bottomLimit) {
          doc.addPage();
          y = drawTableHeader(doc.page.margins.top);
        }

        if (idx % 2 === 1) {
          doc.rect(startX, y, pageWidth, rowHeight).fill('#F8FAFC');
        }
        doc
          .moveTo(startX, y + rowHeight)
          .lineTo(startX + pageWidth, y + rowHeight)
          .lineWidth(0.5)
          .strokeColor('#E2E8F0')
          .stroke();

        let cx = startX;
        payload.columns.forEach((col, i) => {
          doc.fillColor('#0F172A').font('Helvetica').fontSize(7.5).text(
            String(row[col.key] ?? ''),
            cx + 4,
            y + 6,
            {
              width: colWidths[i] - 8,
              align: col.align ?? 'left',
              lineBreak: false,
              ellipsis: true,
            },
          );
          cx += colWidths[i];
        });
        y += rowHeight;
      });
    }

    // Page footers
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      doc.fillColor('#64748B').font('Helvetica').fontSize(7.5).text(
        `BillSphere Confidential Report  •  Page ${i + 1} of ${range.count}`,
        startX,
        doc.page.height - 26,
        { width: pageWidth, align: 'center' },
      );
    }

    doc.end();
  });
}

export async function generateReportExport(
  format: ExportFormat,
  payload: ExportPayload,
): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
  const safeBase = payload.filenameBase.replace(/[^a-zA-Z0-9_-]/g, '-');
  const stamp = payload.generatedAt.slice(0, 10);

  if (format === 'pdf') {
    const buffer = await generatePdfBuffer(payload);
    return {
      buffer,
      contentType: 'application/pdf',
      filename: `${safeBase}-${stamp}.pdf`,
    };
  }

  if (format === 'excel') {
    const buffer = await generateExcelBuffer(payload);
    return {
      buffer,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `${safeBase}-${stamp}.xlsx`,
    };
  }

  const buffer = generateCsvBuffer(payload);
  return {
    buffer,
    contentType: 'text/csv; charset=utf-8',
    filename: `${safeBase}-${stamp}.csv`,
  };
}
