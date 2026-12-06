import "@/lib/client/require-browser";

import type { AiThread, AiThreadSummary } from "@/lib/shared/ai-threads";

async function readError(response: Response, fallback: string) {
  const data: { message?: string } = await response.json().catch(() => ({}));
  return data.message || fallback;
}

export async function listRemoteThreads(): Promise<AiThreadSummary[]> {
  const response = await fetch("/api/ai/threads");
  const payload: { threads?: AiThreadSummary[] } = await response
    .json()
    .catch(() => ({}));
  if (!response.ok) {
    throw new Error(await readError(response, "对话列表读不出来"));
  }
  if (!Array.isArray(payload.threads)) return [];
  return payload.threads.filter(
    (thread) =>
      thread &&
      typeof thread.id === "string" &&
      typeof thread.title === "string" &&
      typeof thread.updatedAt === "number",
  );
}

export async function readRemoteThread(id: string): Promise<AiThread | null> {
  const response = await fetch(`/api/ai/threads/${id}`);
  if (response.status === 404) return null;
  const payload: Partial<AiThread> = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(await readError(response, "这段对话读不出来"));
  }
  if (!Array.isArray(payload.messages)) return null;
  if (typeof payload.id !== "string" || typeof payload.title !== "string") {
    return null;
  }
  return {
    id: payload.id,
    title: payload.title,
    updatedAt:
      typeof payload.updatedAt === "number" ? payload.updatedAt : Date.now(),
    messages: payload.messages.filter(
      (message) =>
        message &&
        typeof message.id === "string" &&
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string",
    ),
  };
}

export async function saveRemoteThread(thread: AiThread) {
  const response = await fetch("/api/ai/threads", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(thread),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "对话暂时存不下"));
  }
}