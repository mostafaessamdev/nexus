import { createWorker, type Worker } from 'tesseract.js';

export type OcrLangSet = 'ara' | 'eng' | 'ara+eng';

export interface OcrResult {
  text: string;
  confidence: number;
}

const workers = new Map<OcrLangSet, Promise<Worker>>();

function getWorker(langs: OcrLangSet, onProgress: (value: number) => void): Promise<Worker> {
  const existing = workers.get(langs);
  if (existing) return existing;
  const created = createWorker(langs, 1, {
    workerPath: '/tesseract/worker.min.js',
    corePath: '/tesseract/core',
    langPath: '/tesseract/lang',
    gzip: true,
    logger: (message: { status?: string; progress?: number }) => {
      if (message.status === 'recognizing text' && typeof message.progress === 'number') {
        onProgress(message.progress);
      }
    },
  });
  workers.set(langs, created);
  return created;
}

export async function runOcr(
  image: string,
  langs: OcrLangSet,
  onProgress: (value: number) => void,
): Promise<OcrResult> {
  const worker = await getWorker(langs, onProgress);
  const { data } = await worker.recognize(image);
  const text = String(data.text ?? '').trim();
  return { text, confidence: Math.round(Number(data.confidence ?? 0)) };
}

export function ocrLangSet(lang: 'ar' | 'en'): OcrLangSet {
  return lang === 'ar' ? 'ara+eng' : 'eng';
}
