import type {
  AiAttachmentMeta,
  AiChatMessage,
  AiConversationSummary,
  AiPortalScope,
  AiStatusResponse,
} from '../shared/aiTypes.ts';
import { getAuthToken } from './api.ts';

let ephemeralSessionId: string | null = null;

function getGuestSessionId(): string {
  if (!ephemeralSessionId) {
    const bytes = new Uint8Array(18);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    ephemeralSessionId = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return ephemeralSessionId;
}

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Rozzor-Session': getGuestSessionId(),
    ...(extra ?? {}),
  };
  const token = getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function fetchAiStatus(): Promise<AiStatusResponse> {
  const res = await fetch('/api/ai/status', { headers: buildHeaders() });
  if (!res.ok) throw new Error('Unable to check assistant availability.');
  return (await res.json()) as AiStatusResponse;
}

export async function fetchAiConversations(): Promise<AiConversationSummary[]> {
  const res = await fetch('/api/ai/conversations', { headers: buildHeaders() });
  if (!res.ok) return [];
  const data = (await res.json()) as { conversations?: AiConversationSummary[] };
  return Array.isArray(data.conversations) ? data.conversations : [];
}

export async function fetchAiConversation(
  id: string
): Promise<{ id: string; title: string; scope: AiPortalScope; messages: AiChatMessage[] } | null> {
  const res = await fetch(`/api/ai/conversations/${encodeURIComponent(id)}`, {
    headers: buildHeaders(),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    conversation?: { id: string; title: string; scope: AiPortalScope; messages: AiChatMessage[] };
  };
  return data.conversation ?? null;
}

export function uploadAiAttachment(params: {
  file: File;
  signal?: AbortSignal;
  onProgress?: (pct: number) => void;
}): Promise<{ attachment: AiAttachmentMeta; duplicate: boolean }> {
  return new Promise((resolve, reject) => {
    const { file, signal, onProgress } = params;
    let aborted = false;
    let xhr: XMLHttpRequest | null = null;

    const cleanupAbort = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      aborted = true;
      xhr?.abort();
      cleanupAbort();
      reject(new DOMException('Upload cancelled.', 'AbortError'));
    };

    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    onProgress?.(5);
    fileToBase64(file)
      .then((base64Data) => {
        if (aborted) return;
        onProgress?.(20);
        xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/ai/attachments');
        const headers = buildHeaders({ 'Content-Type': 'application/json' });
        for (const [k, v] of Object.entries(headers)) {
          xhr.setRequestHeader(k, v);
        }
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable && evt.total > 0) {
            const pct = Math.min(95, Math.round(20 + (evt.loaded / evt.total) * 75));
            onProgress?.(pct);
          }
        };
        xhr.onload = () => {
          cleanupAbort();
          let body: { attachment?: AiAttachmentMeta; duplicate?: boolean; error?: string } = {};
          try {
            body = JSON.parse(xhr?.responseText || '{}');
          } catch {
            body = {};
          }
          if (xhr && xhr.status >= 200 && xhr.status < 300 && body.attachment) {
            onProgress?.(100);
            resolve({ attachment: body.attachment, duplicate: Boolean(body.duplicate) });
          } else {
            reject(new Error(body.error || 'File upload failed.'));
          }
        };
        xhr.onerror = () => {
          cleanupAbort();
          reject(new Error('Network error while uploading file.'));
        };
        xhr.onabort = () => {
          cleanupAbort();
          if (!aborted) reject(new DOMException('Upload cancelled.', 'AbortError'));
        };
        xhr.send(
          JSON.stringify({
            fileName: file.name,
            mimeType: file.type,
            base64Data,
          })
        );
      })
      .catch((err) => {
        cleanupAbort();
        reject(err instanceof Error ? err : new Error('Could not read file.'));
      });
  });
}

export async function deleteAiAttachment(id: string): Promise<void> {
  await fetch(`/api/ai/attachments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildHeaders(),
  }).catch(() => {
    // ignore cleanup error
  });
}

export async function sendAiStructuredExtraction(params: {
  conversationId?: string;
  scope: AiPortalScope;
  message: string;
  attachmentIds: string[];
  workspaceSummary?: string;
  signal?: AbortSignal;
}): Promise<{
  conversationId: string;
  userMessage: AiChatMessage;
  assistantMessage: AiChatMessage;
}> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    signal: params.signal,
    body: JSON.stringify({
      conversationId: params.conversationId,
      scope: params.scope,
      message: params.message,
      attachmentIds: params.attachmentIds,
      extractStructured: true,
      stream: false,
      workspaceSummary: params.workspaceSummary,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    conversationId?: string;
    userMessage?: AiChatMessage;
    assistantMessage?: AiChatMessage;
    error?: string;
  };
  if (!res.ok || !data.assistantMessage || !data.userMessage || !data.conversationId) {
    throw new Error(data.error || 'Could not extract structured data from this document.');
  }
  return {
    conversationId: data.conversationId,
    userMessage: data.userMessage,
    assistantMessage: data.assistantMessage,
  };
}

export async function streamAiChat(params: {
  conversationId?: string;
  scope: AiPortalScope;
  message: string;
  attachmentIds: string[];
  workspaceSummary?: string;
  signal?: AbortSignal;
  onStart?: (payload: { conversationId: string; userMessage: AiChatMessage }) => void;
  onDelta: (chunk: string) => void;
  onDone: (payload: { conversationId: string; assistantMessage: AiChatMessage }) => void;
}): Promise<void> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    signal: params.signal,
    body: JSON.stringify({
      conversationId: params.conversationId,
      scope: params.scope,
      message: params.message,
      attachmentIds: params.attachmentIds,
      extractStructured: false,
      stream: true,
      workspaceSummary: params.workspaceSummary,
    }),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Unable to reach the ROZZOR assistant right now.');
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error('Streaming response unavailable.');
  }

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      const line = part.trim();
      if (!line.startsWith('data:')) continue;
      const rawJson = line.slice(5).trim();
      if (!rawJson) continue;
      let event: {
        type?: string;
        conversationId?: string;
        userMessage?: AiChatMessage;
        assistantMessage?: AiChatMessage;
        text?: string;
        error?: string;
      };
      try {
        event = JSON.parse(rawJson);
      } catch {
        continue;
      }
      if (event.type === 'start' && event.conversationId && event.userMessage) {
        params.onStart?.({ conversationId: event.conversationId, userMessage: event.userMessage });
      } else if (event.type === 'delta' && event.text) {
        params.onDelta(event.text);
      } else if (event.type === 'done' && event.conversationId && event.assistantMessage) {
        params.onDone({
          conversationId: event.conversationId,
          assistantMessage: event.assistantMessage,
        });
      } else if (event.type === 'error') {
        throw new Error(event.error || 'Assistant encountered an error.');
      }
    }
  }
}
