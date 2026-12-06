export const AI_THREAD_LIMIT = 80;

export const AI_THREAD_PAGE = 10;

export type AiChatTurn = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export type AiThread = {
  id: string;
  title: string;
  updatedAt: number;
  messages: AiChatTurn[];
};

export type AiThreadSummary = {
  id: string;
  title: string;
  updatedAt: number;
};

export function titleFromMessages(messages: AiChatTurn[]) {
  const text =
    messages
      .find((message) => message.role === "user")
      ?.content.replace(/\s+/g, " ")
      .trim() || "新对话";
  return text.length > 24 ? `${text.slice(0, 24)}…` : text;
}