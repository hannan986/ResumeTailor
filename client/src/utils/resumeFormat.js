import jsPDF from 'jspdf';

// Strip markdown symbols from text
export function cleanMarkdown(text) {
  if (!text) return '';
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')   // **bold** → bold
    .replace(/\*(.*?)\*/g, '$1')        // *italic* → italic
    .replace(/__(.*?)__/g, '$1')        // __bold__ → bold
    .replace(/^#{1,6}\s+/gm, '')        // ## Heading → Heading
    .replace(/^---+$/gm, '')            // --- dividers → removed
    .replace(/`(.*?)`/g, '$1')          // `code` → code
    .trim();
}

// Detect if a line is a section header
function isHeader(line) {
  const trimmed = line.trim();
  if (!trimmed) return false;
  // All caps line (name, section titles)
  if (trimmed === trimmed.toUpperCase() && trimmed.length > 2 && !/^\d/.test(trimmed)) return true;
  // Lines ending with colon
  if (trimmed.endsWith(':') && trimmed.length < 60) return true;
  // Job role lines like "08/24 – Present | Sr. Analyst at Company"
  if (/^\d{1,2}\/\d{2}/.test(trimmed) || /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\/\d{2}/.test(trimmed)) return true;
  return false;
}

// Download as professional PDF
export function downloadPDF(text, filename) {
  const cleaned = cleanMarkdown(text);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 50;
  const maxWidth = pageWidth - margin * 2;
  let y = 55;

  const lines = cleaned.split('\n');

  lines.forEach((rawLine) => {
    const line = rawLine.trimEnd();

    // Extra spacing before headers
    if (isHeader(line) && line.trim()) {
      y += 6;
    }

    const isBold = isHeader(line);
    const fontSize = isBold && line.trim() === line.trim().toUpperCase() && line.trim().length < 40 ? 12 : 10.5;

    doc.setFontSize(fontSize);
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');

    if (!line.trim()) {
      y += 8; // blank line spacing
      return;
    }

    const wrapped = doc.splitTextToSize(line, maxWidth);
    wrapped.forEach((wline, i) => {
      if (y > pageHeight - 45) {
        doc.addPage();
        y = 55;
      }
      // Only first sub-line is bold; continuation lines are normal
      if (i > 0) doc.setFont('helvetica', 'normal');
      doc.text(wline, margin, y);
      y += fontSize + 4;
    });

    // Extra spacing after headers
    if (isBold) y += 2;
  });

  doc.save(`${filename}.pdf`);
}

// Download as Word (.doc via HTML)
export function downloadWord(text, filename) {
  const cleaned = cleanMarkdown(text);

  const htmlLines = cleaned.split('\n').map(line => {
    const escaped = line
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    if (!escaped.trim()) return '<p style="margin:4px 0">&nbsp;</p>';

    if (isHeader(line)) {
      return `<p style="margin:10px 0 2px 0; font-weight:bold; font-size:11pt;">${escaped}</p>`;
    }

    if (line.trim().startsWith('•')) {
      return `<p style="margin:3px 0 3px 16px; font-size:10.5pt;">${escaped}</p>`;
    }

    return `<p style="margin:3px 0; font-size:10.5pt;">${escaped}</p>`;
  });

  const htmlContent = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office'
          xmlns:w='urn:schemas-microsoft-com:office:word'
          xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset='utf-8'>
      <title>${filename}</title>
      <style>
        body {
          font-family: Calibri, Arial, sans-serif;
          margin: 1in;
          line-height: 1.4;
          color: #000;
        }
      </style>
    </head>
    <body>${htmlLines.join('\n')}</body>
    </html>`;

  const blob = new Blob([htmlContent], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}
