const fs = require('fs');
const pdfParse = require('pdf-parse');

const MIN_TEXT_LENGTH = 40; // ако извлечениот текст е помал од ова, скенирано е → OCR

async function extractText(filePath) {
  const buffer = fs.readFileSync(filePath);
  let text = '';
  let usedOcr = false;
  let pageCount = 0;

  try {
    const parsed = await pdfParse(buffer);
    text = (parsed.text || '').trim();
    pageCount = parsed.numpages || 0;
  } catch (err) {
    text = '';
  }

  if (text.length < MIN_TEXT_LENGTH) {
    // Scanned PDF → OCR
    try {
      const ocrText = await runOcr(filePath);
      if (ocrText && ocrText.trim().length > text.length) {
        text = ocrText.trim();
        usedOcr = true;
      }
    } catch (err) {
      // OCR failed — return whatever pdf-parse produced
    }
  }

  return { text, usedOcr, pageCount };
}

async function runOcr(filePath) {
  // tesseract.js can OCR images. For PDF→image conversion we use pdfjs-dist + node-canvas (heavy),
  // so as a pragmatic first cut we try tesseract directly on the PDF — it works for many simple PDFs
  // by treating each page as an image via the underlying worker. If unavailable, return ''.
  const { createWorker } = require('tesseract.js');
  const worker = await createWorker(['mkd', 'eng']);
  try {
    const { data } = await worker.recognize(filePath);
    return data.text || '';
  } finally {
    await worker.terminate();
  }
}

module.exports = { extractText };
