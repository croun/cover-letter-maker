import {
  buildFilename,
  buildLetterDocument,
  fieldOrPlaceholder,
  type CoverLetterData,
  type IncludedFields,
  type LetterSegment,
  type LetterStyleOptions,
} from './letter';

function segmentsToString(segments: LetterSegment[], data: CoverLetterData): string {
  return segments
    .map((seg) => (seg.type === 'text' ? seg.text : fieldOrPlaceholder(data, seg.key)))
    .join('')
    // Standard PDF Times uses WinAnsi; normalize curly quotes to ASCII so every PDF viewer renders cleanly.
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[—–]/g, '-');
}

/**
 * Generates an ATS-friendly vector text PDF in Harvard cover letter format
 * with exact 1-inch margins, US Letter or A4 dimensions, and selected font size.
 */
export async function buildLetterPdfBlob(
  data: CoverLetterData,
  style: LetterStyleOptions,
  included: IncludedFields
): Promise<Blob> {
  const { jsPDF } = await import('jspdf');

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: style.pageSize === 'a4' ? 'a4' : 'letter',
  });

  const margin = 72; // 1 inch
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const maxLineWidth = pageWidth - margin * 2;
  const fontSize = style.fontSizePt;
  const lineHeight = fontSize * 1.48;
  const paragraphGap = fontSize * 1.05;
  const blockGap = fontSize * 1.5;

  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
  };

  const drawWrappedLines = (
    text: string,
    opts: { size?: number; bold?: boolean; gapAfter?: number } = {}
  ) => {
    const size = opts.size ?? fontSize;
    const step = size * 1.48;
    pdf.setFont('times', opts.bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(17, 17, 17);

    const lines = pdf.splitTextToSize(text, maxLineWidth) as string[];
    for (const line of lines) {
      ensureSpace(step);
      pdf.text(line, margin, y + size * 0.85);
      y += step;
    }
    if (opts.gapAfter) {
      y += opts.gapAfter;
    }
  };

  const doc = buildLetterDocument(included);

  // Header block
  const hasHeader = Boolean(doc.headerName || doc.headerContact || doc.headerDate);
  if (hasHeader) {
    if (doc.headerName) {
      drawWrappedLines(segmentsToString(doc.headerName, data), {
        size: fontSize + 2,
        bold: true,
      });
    }
    if (doc.headerContact) {
      drawWrappedLines(segmentsToString(doc.headerContact, data));
    }
    if (doc.headerDate) {
      drawWrappedLines(segmentsToString(doc.headerDate, data));
    }
    y += blockGap - (lineHeight - fontSize);
  }

  // Recipient block
  if (doc.recipientLines.length > 0) {
    for (const line of doc.recipientLines) {
      drawWrappedLines(segmentsToString(line, data));
    }
    y += blockGap - (lineHeight - fontSize);
  }

  // Salutation
  drawWrappedLines(segmentsToString(doc.salutation, data), { gapAfter: paragraphGap });

  // Body paragraphs
  for (const para of doc.paragraphs) {
    drawWrappedLines(segmentsToString(para, data), { gapAfter: paragraphGap });
  }

  // Closing
  y += blockGap * 0.35;
  drawWrappedLines('Sincerely,');
  if (doc.closingName) {
    drawWrappedLines(segmentsToString(doc.closingName, data));
  }

  return pdf.output('blob');
}

export async function downloadLetterPdf(
  data: CoverLetterData,
  style: LetterStyleOptions,
  included: IncludedFields
): Promise<void> {
  const blob = await buildLetterPdfBlob(data, style, included);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildFilename(data, 'pdf');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
