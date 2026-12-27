import "client-only";

import type { AiThread, AiThreadSummary } from "@/lib/shared/ai-threads";

const KEEPALIVE_MAX_BYTES = 60_000;

async function readError(response: Response, fallback: string) {
  const data: { message?: string } = await response.json().catch(() => ({}));
  return data.message || fallback;
}

export async function listRemoteThreads(): Promise<AiThreadSummary[]> {
  const response = await fetch("/api/ai/threads");
  if (!response.ok) {
    throw new Error(await readError(response, "对话列表读不出来"));
  }
  const payload = (await response.json()) as { threads?: AiThreadSummary[] };
  return payload.threads ?? [];
}

export async function readRemoteThread(id: string): Promise<AiThread | null> {
  const response = await fetch(`/api/ai/threads/${id}`);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(await readError(response, "这段对话读不出来"));
  }
  return (await response.json()) as AiThread;
}

export async function saveRemoteThread(
  thread: AiThread,
  options?: { keepalive?: boolean },
) {
  const body = JSON.stringify(thread);
  const useKeepalive =
    Boolean(options?.keepalive) &&
    new TextEncoder().encode(body).length <= KEEPALIVE_MAX_BYTES;
  const response = await fetch("/api/ai/threads", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body,
    ...(useKeepalive ? { keepalive: true } : {}),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "对话暂时存不下"));
  }
}

export async function renameRemoteThread(id: string, title: string) {
  const response = await fetch(`/api/ai/threads/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "标题暂时改不了"));
  }
  const payload = (await response.json().catch(() => ({}))) as {
    title?: string;
  };
  return payload.title ?? title;
}

export async function deleteRemoteThread(id: string) {
  const response = await fetch(`/api/ai/threads/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error(await readError(response, "对话暂时删不掉"));
  }
}
