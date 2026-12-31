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
  options?: { signal?: AbortSignal; timeoutMs?: number }
): Promise<T> => {
  const response = await request<ServerEnvelope<T>>(path, body, options?.signal, options?.timeoutMs);
  emitUsage(response.usage);
  if (!response || response.error) {
    const error = new Error(response?.error || 'Server request failed') as Error & {
      code?: string;
      status?: number;
      usage?: ServerUsage;
    };
    error.code = response?.code;
    error.status = (response as any)?.status;
    error.usage = response?.usage;
    throw error;
  }
  return response;
};

async function request<T>(
  path: string,
  body: Record<string, unknown>,
  externalSignal?: AbortSignal,
  timeoutMs = 12_000
): Promise<T> {
  if (!API_BASE_URL) throw new Error('Lexi server is not configured. Please update the app.');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const offlineErr = new Error('No internet connection. Please check your network and try again.') as Error & { code?: string };
    offlineErr.code = 'NETWORK_OFFLINE';
    throw offlineErr;
  }
  let token = '';
  try { token = (await FirebaseAuthentication.getIdToken()).token; }
  catch { throw new Error('Please sign in again to use this feature.'); }

  const controller = new AbortController();
  let timedOut = false;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timeout = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    const response = await fetch(`${API_BASE_URL}/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body), signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      data.status = response.status;
      if (!data.error) data.error = `Request failed (${response.status})`;
    }
    return data as T;
  } catch (err: any) {
    if (timedOut) {
      const timeoutErr = new Error('Request timed out. Please try again.') as Error & { code?: string; status?: number };
      timeoutErr.code = 'CLIENT_TIMEOUT';
      timeoutErr.status = 504;
      throw timeoutErr;
    }
    if (err?.name === 'TypeError' || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      const netErr = new Error('No internet connection. Please check your network and try again.') as Error & { code?: string };
      netErr.code = 'NETWORK_OFFLINE';
      throw netErr;
    }
    throw err;
  } finally {
    window.clearTimeout(timeout);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
  }
}
