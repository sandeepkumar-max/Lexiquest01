import { FirebaseAuthentication } from '@capacitor-firebase/authentication';

export type ServerUsage = {
  ai: { used: number; limit: number; remaining: number; unlimited: boolean };
  dictionary: { used: number; limit: number; bonus: number; remaining: number; unlimited: boolean };
};

type ServerEnvelope<T> = T & { usage?: ServerUsage; error?: string; code?: string };

// This public URL identifies our server; it never contains a provider API key.
const API_BASE_URL = (import.meta.env.VITE_LEXI_API_BASE_URL as string | undefined)?.replace(/\/$/, '');

const emitUsage = (usage?: ServerUsage) => {
  if (usage && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ServerUsage>('lexi:usage-updated', { detail: usage }));
  }
};

export const getServerUsage = async (): Promise<ServerUsage> => {
  const response = await request<ServerEnvelope<{ usage: ServerUsage }>>('usage', {});
  if (!response.usage) throw new Error('Usage data unavailable');
  return response.usage;
};

export const requestLexiApi = async <T>(
  path: string,
  body: Record<string, unknown>,
  options?: { signal?: AbortSignal }
): Promise<T> => {
  const response = await request<ServerEnvelope<T>>(path, body, options?.signal);
  emitUsage(response.usage);
  if (!response || response.error) {
    const error = new Error(response?.error || 'Server request failed');
    (error as Error & { code?: string; usage?: ServerUsage }).code = response?.code;
    (error as Error & { code?: string; usage?: ServerUsage }).usage = response?.usage;
    throw error;
  }
  return response;
};

async function request<T>(path: string, body: Record<string, unknown>, externalSignal?: AbortSignal): Promise<T> {
  if (!API_BASE_URL) throw new Error('Lexi server is not configured. Please update the app.');
  let token = '';
  try { token = (await FirebaseAuthentication.getIdToken()).token; }
  catch { throw new Error('Please sign in again to use this feature.'); }

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timeout = window.setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(`${API_BASE_URL}/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body), signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok && !data.error) data.error = `Request failed (${response.status})`;
    return data as T;
  } finally {
    window.clearTimeout(timeout);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
  }
}
