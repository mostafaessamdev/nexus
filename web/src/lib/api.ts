import type { AiSuccess, Detail, Lang, Status } from './types';

// On GitHub Pages the app is served from a different origin than the API, so the
// backend URL is baked in at build time. Empty means same-origin (Vercel / local).
const RAW_BASE = ((import.meta.env.VITE_API_BASE as string | undefined) ?? '').trim();
const API_BASE = RAW_BASE.replace(/\/+$/, '');
const ENDPOINT = `${API_BASE}/api/ai`;

export class NexusApiError extends Error {
  code: string;
  retryAfter?: number;
  constructor(code: string, message: string, retryAfter?: number) {
    super(message);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export async function fetchStatus(): Promise<Status> {
  const response = await fetch(ENDPOINT, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new NexusApiError('status', 'Could not reach the NEXUS server.');
  return (await response.json()) as Status;
}

interface CallInput {
  op: 'describe' | 'ask' | 'read';
  image: string;
  mime: string;
  lang: Lang;
  detail?: Detail;
  question?: string;
  key?: string | null;
  signal?: AbortSignal;
}

export async function callAi(input: CallInput): Promise<AiSuccess> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (input.key) headers['x-nexus-key'] = input.key;

  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers,
      signal: input.signal,
      body: JSON.stringify({
        op: input.op,
        image: input.image,
        mime: input.mime,
        lang: input.lang,
        detail: input.detail ?? 'standard',
        question: input.question,
      }),
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new NexusApiError('offline', 'No connection. Check the network and try again.');
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok || !body || (body as { ok?: boolean }).ok !== true) {
    const error = (body as { error?: { code?: string; message?: string; retry_after?: number } } | null)?.error;
    throw new NexusApiError(
      error?.code ?? 'server',
      error?.message ?? 'The server could not answer. Try again.',
      error?.retry_after,
    );
  }
  return body as AiSuccess;
}
