import type {
  CollectionAnswersResponse,
  CollectionDetail,
  CollectionListResponse,
  DemoSpec
} from "./types";

const API_BASE = import.meta.env.VITE_API_BASE ?? "";

function apiUrl(path: string): string {
  return API_BASE ? `${API_BASE}${path}` : path;
}

export type SsePayload = {
  chunk?: string;
  done?: boolean;
};

type SseHandlers = {
  onOpen?: () => void;
  onMessage: (payload: SsePayload) => void;
  onError?: (message: string) => void;
};

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), init);
  if (!response.ok) {
    throw new Error(`request failed: ${response.status}`);
  }
  return (await response.json()) as T;
}

export function fetchCollections(page: number, pageSize: number): Promise<CollectionListResponse> {
  return requestJson<CollectionListResponse>(`/api/interview/collections?page=${page}&pageSize=${pageSize}`);
}

export function fetchCollectionDetail(slug: string): Promise<CollectionDetail> {
  return requestJson<CollectionDetail>(`/api/interview/collections/${slug}`);
}

export function fetchCollectionAnswers(slug: string): Promise<CollectionAnswersResponse> {
  return requestJson<CollectionAnswersResponse>(`/api/interview/collections/${slug}/answers`);
}

export function runAnswerDemo(spec: DemoSpec): Promise<unknown> {
  return requestJson<unknown>(spec.path, {
    method: spec.method,
    headers: spec.body ? { "content-type": "application/json" } : undefined,
    body: spec.body ? JSON.stringify(spec.body) : undefined
  });
}

export function runAnswerSseDemo(spec: DemoSpec, handlers: SseHandlers): () => void {
  const source = new EventSource(apiUrl(spec.path));
  source.onopen = () => handlers.onOpen?.();
  source.onmessage = (event) => {
    try {
      const parsed = JSON.parse(event.data) as SsePayload;
      handlers.onMessage(parsed);
    } catch {
      handlers.onMessage({ chunk: event.data, done: false });
    }
  };
  source.onerror = () => {
    handlers.onError?.("SSE 连接异常，请重试");
    source.close();
  };
  return () => source.close();
}
