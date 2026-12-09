import type { Capture, Lang, Mode } from './types';

const ACTIVITY_KEY = 'nexus.activity.v1';
const MAX_ITEMS = 6;

export interface ActivityItem {
  id: string;
  mode: Mode;
  text: string;
  thumb: string;
  ts: number;
}

export function loadActivity(): ActivityItem[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ActivityItem[]).slice(0, MAX_ITEMS) : [];
  } catch {
    return [];
  }
}

export function saveActivity(items: ActivityItem[]): void {
  try {
    localStorage.setItem(ACTIVITY_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
  } catch {
    /* storage full or blocked: activity is a convenience, not core */
  }
}

export function clearActivity(): void {
  try {
    localStorage.removeItem(ACTIVITY_KEY);
  } catch {
    /* ignore */
  }
}

export function makeThumb(capture: Capture): string {
  const canvas = document.createElement('canvas');
  const size = 128;
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return '';
  const image = new Image();
  image.src = capture.dataUrl;
  if (image.complete) {
    context.drawImage(image, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.6);
  }
  return '';
}

export function makeThumbAsync(capture: Capture): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      const size = 128;
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext('2d');
      if (!context) return resolve('');
      const scale = Math.max(size / image.width, size / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.6));
    };
    image.onerror = () => resolve('');
    image.src = capture.dataUrl;
  });
}

export function relativeTime(ts: number, lang: Lang): string {
  const diff = Math.max(0, Date.now() - ts);
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return lang === 'ar' ? 'الآن' : 'just now';
  if (minutes < 60) return lang === 'ar' ? `منذ ${minutes} دقيقة` : `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return lang === 'ar' ? `منذ ${hours} ساعة` : `${hours} h ago`;
  const days = Math.round(hours / 24);
  return lang === 'ar' ? `منذ ${days} يوم` : `${days} d ago`;
}
