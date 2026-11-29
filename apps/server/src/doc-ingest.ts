import mammoth from 'mammoth';
import { getDocumentProxy } from 'unpdf';
import { fromBuffer } from 'yauzl';
import { ApiError } from './db/store.js';

const maxBytes = 5 * 1024 * 1024;
const maxText = 100_000;
const unsupported = () => new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE');

async function checkDocx(bytes: Buffer) {
  await new Promise<void>((resolve, reject) => {
    fromBuffer(bytes, { lazyEntries: true, strictFileNames: true }, (error, archive) => {
      if (error || !archive) return reject(unsupported());
      let size = 0;
      let document = false;
      const names = new Set<string>();
      archive.on('error', () => reject(unsupported()));
      archive.on('entry', (entry) => {
        size += entry.uncompressedSize;
        if (size > 30 * 1024 * 1024 || archive.entryCount > 1000 || names.has(entry.fileName)) {
          archive.close();
          reject(unsupported());
          return;
        }
        names.add(entry.fileName);
        document ||= entry.fileName === 'word/document.xml';
        archive.readEntry();
      });
      archive.on('end', () => (document ? resolve() : reject(unsupported())));
      archive.readEntry();
    });
  });
}

async function extractPdf(bytes: Buffer) {
  const pdf = await getDocumentProxy(Uint8Array.from(bytes), {
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: false,
    useWasm: false,
    stopAtErrors: true,
    verbosity: 0,
  });
  try {
    let output = '';
    for (let n = 1; n <= pdf.numPages && output.length <= maxText; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      for (const item of content.items) {
        if (!('str' in item)) continue;
        output += item.str + (item.hasEOL ? '\n' : ' ');
        if (output.length > maxText) break;
      }
      output += '\n\n';
      page.cleanup();
    }
    return output;
  } finally {
    await pdf.loadingTask.destroy();
  }
}

export async function parseDocument(filename: string, bytes: Buffer) {
  if (bytes.length > maxBytes) throw new ApiError(413, 'PAYLOAD_TOO_LARGE');
  const format = filename.toLowerCase().split('.').pop();
  const isPdf = bytes.subarray(0, 5).toString('ascii') === '%PDF-';
  const isZip = bytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
  let text: string;
  try {
    if (format === 'pdf' && isPdf) text = await extractPdf(bytes);
    else if (format === 'docx' && isZip) {
      await checkDocx(bytes);
      text = (await mammoth.extractRawText({ buffer: bytes })).value;
    } else if ((format === 'md' || format === 'txt') && !isPdf && !isZip && !bytes.includes(0)) {
      text = new TextDecoder('utf8', { fatal: true }).decode(bytes);
    } else throw unsupported();
  } catch {
    throw unsupported();
  }
  text = text.replace(/\r\n?/g, '\n').trim();
  const truncated = text.length > maxText;
  const rawText = text.slice(0, maxText);
  return {
    format,
    rawText,
    truncated,
    charCount: rawText.length,
    paragraphs: rawText
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean),
  };
}
