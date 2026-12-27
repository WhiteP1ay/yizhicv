import "client-only";

import { parseResumeDocument } from "@/lib/shared/resume-document";
import type { YizhiResume } from "@/types/resume";

const STORAGE_PREFIX = "yizhicv.resume.local.v2";
const LEGACY_PREFIX = "yizhicv.resume.local.v1";

function storageKey(userId: string, id: string) {
  return `${STORAGE_PREFIX}:${userId}:${id}`;
}

export function writeLocalResume(userId: string, resume: YizhiResume) {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(
      storageKey(userId, resume.metadata.id),
      JSON.stringify(resume),
    );
  } catch {
    // quota / private mode：不阻塞编辑
  }
}

export function readLocalResume(
  userId: string,
  id: string,
): YizhiResume | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.localStorage.getItem(storageKey(userId, id));
    if (!raw) return null;
    return parseResumeDocument(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function removeLocalResume(userId: string, id: string) {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.removeItem(storageKey(userId, id));
  } catch {
    // ignore
  }
}

/** 退出登录时清空当前浏览器中的本机简历备份（含旧版无 userId 键），防公用设备隐私泄露 */
export function clearLocalResumes() {
  if (typeof window === "undefined") return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (
        key &&
        (key.startsWith(`${STORAGE_PREFIX}:`) ||
          key.startsWith(`${LEGACY_PREFIX}:`))
      ) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}
