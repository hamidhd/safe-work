import { settingsApi } from './api';

export interface OfflineAISettings {
  enabled: boolean;
  endpoint: string;
  model: string;
  preferOffline: boolean;
}

const DEFAULT_SETTINGS: OfflineAISettings = {
  enabled: false,
  endpoint: 'http://localhost:11434',
  model: 'llama3.1',
  preferOffline: false,
};

let cachedAiSettings: OfflineAISettings = { ...DEFAULT_SETTINGS };

export function getOfflineAISettings(): OfflineAISettings {
  return cachedAiSettings;
}

export async function loadOfflineAISettings(): Promise<OfflineAISettings> {
  try {
    const settings = await settingsApi.get();
    cachedAiSettings = {
      enabled: settings.offlineAiEnabled === 'true',
      endpoint: settings.offlineAiEndpoint || DEFAULT_SETTINGS.endpoint,
      model: settings.offlineAiModel || DEFAULT_SETTINGS.model,
      preferOffline: settings.offlineAiPreferOffline === 'true',
    };
  } catch {
    // keep cached defaults if server unavailable
  }
  return cachedAiSettings;
}

export async function saveOfflineAISettings(s: OfflineAISettings): Promise<void> {
  cachedAiSettings = { ...s };
  try {
    await settingsApi.update({
      offlineAiEnabled: String(s.enabled),
      offlineAiEndpoint: s.endpoint,
      offlineAiModel: s.model,
      offlineAiPreferOffline: String(s.preferOffline),
    });
  } catch {
    // ignore save error
  }
}

export async function pingOllama(endpoint: string, timeoutMs = 2500): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(`${endpoint.replace(/\/$/, '')}/api/tags`, { signal: ctrl.signal });
    return resp.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface StreamHandlers {
  onDelta: (chunk: string) => void;
  onSource?: (source: 'ollama' | 'cloud') => void;
}

async function streamOllama(
  endpoint: string,
  model: string,
  messages: ChatMessage[],
  handlers: StreamHandlers
): Promise<boolean> {
  try {
    const resp = await fetch(`${endpoint.replace(/\/$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, stream: true }),
    });
    if (!resp.ok || !resp.body) return false;
    handlers.onSource?.('ollama');
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line) continue;
        try {
          const obj = JSON.parse(line);
          const delta = obj?.message?.content;
          if (delta) handlers.onDelta(delta);
        } catch {
          // ignore malformed line
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}

export async function streamChat(
  messages: ChatMessage[],
  pageContext: string | undefined,
  handlers: StreamHandlers
): Promise<{ ok: boolean; source?: 'ollama' | 'cloud' }> {
  const settings = await loadOfflineAISettings();

  if (settings.enabled) {
    const sysMessages: ChatMessage[] = pageContext
      ? [{ role: 'system', content: `زمینه صفحه فعلی: ${pageContext}` }, ...messages]
      : messages;
    const ok = await streamOllama(settings.endpoint, settings.model, sysMessages, handlers);
    if (ok) return { ok: true, source: 'ollama' };
  }

  return { ok: false };
}
