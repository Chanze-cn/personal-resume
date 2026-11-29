import { expect, it, vi } from 'vitest';
import { parseDocument } from './doc-ingest.js';
const docx = Buffer.from(
  'UEsDBBQAAAAAALSAfV2sbhJa3AAAANwAAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbDxUeXBlcyB4bWxucz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3BhY2thZ2UvMjAwNi9jb250ZW50LXR5cGVzIj48T3ZlcnJpZGUgUGFydE5hbWU9Ii93b3JkL2RvY3VtZW50LnhtbCIgQ29udGVudFR5cGU9ImFwcGxpY2F0aW9uL3ZuZC5vcGVueG1sZm9ybWF0cy1vZmZpY2Vkb2N1bWVudC53b3JkcHJvY2Vzc2luZ21sLmRvY3VtZW50Lm1haW4reG1sIi8+PC9UeXBlcz5QSwMEFAAAAAAAtIB9XQqRTyieAAAAngAAABEAAAB3b3JkL2RvY3VtZW50LnhtbDx3OmRvY3VtZW50IHhtbG5zOnc9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy93b3JkcHJvY2Vzc2luZ21sLzIwMDYvbWFpbiI+PHc6Ym9keT48dzpwPjx3OnI+PHc6dD5ET0NYIGZpeHR1cmU8L3c6dD48L3c6cj48L3c6cD48L3c6Ym9keT48L3c6ZG9jdW1lbnQ+UEsBAhQDFAAAAAAAtIB9XaxuElrcAAAA3AAAABMAAAAAAAAAAAAAAIABAAAAAFtDb250ZW50X1R5cGVzXS54bWxQSwECFAMUAAAAAAC0gH1dCpFPKJ4AAACeAAAAEQAAAAAAAAAAAAAAgAENAQAAd29yZC9kb2N1bWVudC54bWxQSwUGAAAAAAIAAgCAAAAA2gEAAAAA',
  'base64',
);

function pdfFixture() {
  const content = 'BT /F1 12 Tf 20 100 Td (PDF fixture) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += index + 1 + ' 0 obj\n' + object + '\nendobj\n';
    return String(offset).padStart(10, '0') + ' 00000 n \n';
  });
  const start = pdf.length;
  pdf +=
    'xref\n0 6\n0000000000 65535 f \n' +
    offsets.join('') +
    'trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n' +
    start +
    '\n%%EOF\n';
  return Buffer.from(pdf);
}

it('TC-AI-011 extracts PDF, DOCX and Markdown without network requests', async () => {
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(new Error('Unexpected network request'));
  try {
    expect(await parseDocument('fixture.pdf', pdfFixture())).toMatchObject({
      format: 'pdf',
      paragraphs: ['PDF fixture'],
    });
    expect(await parseDocument('fixture.docx', docx)).toMatchObject({
      format: 'docx',
      paragraphs: ['DOCX fixture'],
    });
    expect(
      await parseDocument('fixture.md', Buffer.from('# Fixture\r\n\r\nExperience')),
    ).toMatchObject({ format: 'md', paragraphs: ['# Fixture', 'Experience'] });
    expect(await parseDocument('fixture.txt', Buffer.alloc(100_001, 65))).toMatchObject({
      truncated: true,
      charCount: 100_000,
    });
    expect(fetch).not.toHaveBeenCalled();
    await expect(parseDocument('fake.docx', Buffer.from('fake'))).rejects.toMatchObject({
      statusCode: 415,
    });
    await expect(parseDocument('fake.md', pdfFixture())).rejects.toMatchObject({ statusCode: 415 });
    await expect(
      parseDocument('oversized.md', Buffer.alloc(5 * 1024 * 1024 + 1)),
    ).rejects.toMatchObject({ statusCode: 413 });
  } finally {
    fetch.mockRestore();
  }
});
