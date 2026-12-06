import "@/lib/client/require-browser";

import { parseResumeDocument } from "@/lib/shared/resume-document";
import type { YizhiResume } from "@/types/resume";

const STORAGE_PREFIX = "yizhicv.resume.local.v1";

function storageKey(id: string) {
  return `${STORAGE_PREFIX}:${id}`;
}

export function writeLocalResume(resume: YizhiResume) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(resume.metadata.id), JSON.stringify(resume));
  } catch {
    // quota / private mode：不阻塞编辑
  }
}

export function readLocalResume(id: string): YizhiResume | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey(id));
    if (!raw) return null;
    return parseResumeDocument(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function removeLocalResume(id: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(storageKey(id));
  } catch {
    // ignore
  }
}