export type Lang = 'ar' | 'en';
export type Mode = 'explore' | 'read' | 'ask';
export type Detail = 'brief' | 'standard' | 'detailed';
export type TextScale = 'md' | 'lg' | 'xl';
export type Contrast = 'normal' | 'high';
export type Motion = 'full' | 'reduced';
export type Theme = 'dark' | 'light';

export interface Prefs {
  lang: Lang;
  sound: boolean;
  rate: number;
  textScale: TextScale;
  contrast: Contrast;
  motion: Motion;
  detail: Detail;
  theme: Theme;
}

export interface Status {
  ok: boolean;
  configured: boolean;
  provider: string;
  model: string;
  browser_key_allowed: boolean;
  remaining_today: number;
  version: string;
}

export interface AiSuccess {
  ok: true;
  op: 'describe' | 'ask' | 'read';
  text: string;
  summary?: string;
  detail?: string;
  items?: string[];
  lang_detected?: string;
  model: string;
  provider: string;
  latency_ms: number;
}

export interface Capture {
  dataUrl: string;
  base64: string;
  mime: string;
  width: number;
  height: number;
}
