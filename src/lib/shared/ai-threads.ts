import { z } from "zod";

export const AI_THREAD_LIMIT = 80;
export const AI_THREAD_PAGE = 10;
export const AI_THREAD_TITLE_MAX = 40;
export const AI_MAX_MESSAGES = 80;
export const AI_MAX_MESSAGE_CHARS = 8000;
export const AI_MAX_FILES_PER_MESSAGE = 5;

export const aiFileAttachmentSchema = z.object({
  id: z.string().trim().min(1).max(128),
  filename: z
    .string()
    .trim()
    .transform((value) => (value ? value.slice(0, 120) : "附件")),
});
export type AiFileAttachment = z.infer<typeof aiFileAttachmentSchema>;

export const aiChatTurnSchema = z
  .object({
    id: z.uuid(),
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().max(AI_MAX_MESSAGE_CHARS),
    reasoning: z
      .string()
      .trim()
      .max(AI_MAX_MESSAGE_CHARS * 2)
      .optional(),
    files: z
      .array(aiFileAttachmentSchema)
      .max(AI_MAX_FILES_PER_MESSAGE)
      .optional(),
  })
  .refine((turn) => turn.content.length > 0 || (turn.files?.length ?? 0) > 0);
export type AiChatTurn = z.infer<typeof aiChatTurnSchema>;

export const aiThreadSchema = z.object({
  id: z.uuid(),
  title: z.string().optional(),
  updatedAt: z.number().finite().optional(),
  messages: z.array(aiChatTurnSchema).min(1).max(AI_MAX_MESSAGES),
});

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

export function sanitizeThreadTitle(title: string) {
  return title.replace(/\s+/g, " ").trim().slice(0, AI_THREAD_TITLE_MAX);
}

export function titleFromMessages(messages: AiChatTurn[]) {
  const text =
    messages
      .find((message) => message.role === "user")
      ?.content.replace(/\s+/g, " ")
      .trim() || "新对话";
  return text.length > 24 ? `${text.slice(0, 24)}…` : text;
}
