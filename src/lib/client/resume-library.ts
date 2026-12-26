import "@/lib/client/require-browser";

import {
  readLocalResume,
  removeLocalResume,
  writeLocalResume,
} from "@/lib/client/resume-local-cache";
import {
  deleteRemoteResume,
  listRemoteResumes,
  readRemoteResume,
  saveRemoteResume,
} from "@/lib/client/resumes-remote";
import { blankResume } from "@/lib/shared/resume-document";
import type { ResumeTemplateId } from "@/lib/shared/resume-templates";
import type { YizhiResume } from "@/types/resume";

const PERSIST_IDLE_MS = 2000;

const remoteTimers = new Map<string, ReturnType<typeof setTimeout>>();
const lastSavedSnapshot = new Map<string, string>();
const persistInFlight = new Set<string>();
const persistQueued = new Map<string, YizhiResume>();

function resumeSnapshot(resume: YizhiResume) {
  return JSON.stringify(resume);
}

function isResumeDirty(resume: YizhiResume) {
  const id = resume.metadata.id;
  return lastSavedSnapshot.get(id) !== resumeSnapshot(resume);
}

export function isResumeRemoteDirty(resume: YizhiResume) {
  return isResumeDirty(resume);
}

/** 编辑区每次变更：先写本机 JSON，再排队服务端 */
export function mirrorLocalResume(resume: YizhiResume) {
  writeLocalResume(resume);
}

/** 打开或从服务端载入后，对齐「已保存」快照（仅云端来源重置快照，离线来源保持 dirty 以便保存上云） */
export function markResumeOpened(
  resume: YizhiResume,
  source: "remote" | "local" | "local-newer" = "remote",
) {
  if (source === "remote") {
    lastSavedSnapshot.set(resume.metadata.id, resumeSnapshot(resume));
  } else {
    lastSavedSnapshot.delete(resume.metadata.id);
  }
  writeLocalResume(resume);
}

async function waitResumePersistIdle(id: string) {
  const start = Date.now();
  while (persistInFlight.has(id) && Date.now() - start < 15_000) {
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
}

export type ResumePersistEvent = {
  id: string;
  phase: "saving" | "saved" | "failed";
  source: "auto" | "manual";
};

type ResumePersistListener = (event: ResumePersistEvent) => void;

const persistListeners = new Set<ResumePersistListener>();

function emitPersist(event: ResumePersistEvent) {
  for (const listener of persistListeners) {
    listener(event);
  }
}

export function subscribeResumePersist(listener: ResumePersistListener) {
  persistListeners.add(listener);
  return () => {
    persistListeners.delete(listener);
  };
}

async function runResumePersist(
  resume: YizhiResume,
  source: "auto" | "manual" = "auto",
) {
  const id = resume.metadata.id;
  writeLocalResume(resume);
  if (!isResumeDirty(resume)) return true;

  if (persistInFlight.has(id)) {
    persistQueued.set(id, resume);
    return false;
  }

  persistInFlight.add(id);
  emitPersist({ id, phase: "saving", source });
  const snapshot = resumeSnapshot(resume);
  try {
    await saveRemoteResume(resume);
    lastSavedSnapshot.set(id, snapshot);
    emitPersist({ id, phase: "saved", source });
    return true;
  } catch {
    emitPersist({ id, phase: "failed", source });
    return false;
  } finally {
    persistInFlight.delete(id);
    const queued = persistQueued.get(id);
    if (queued) {
      persistQueued.delete(id);
      if (isResumeDirty(queued)) void runResumePersist(queued, "auto");
    }
  }
}

export type ResumeSaveOutcome = "saved" | "local-only" | "unchanged";

/** 手动保存 / ⌘S：本机立刻写入，并同步服务端 */
export async function saveResumeNow(
  resume: YizhiResume,
): Promise<ResumeSaveOutcome> {
  writeLocalResume(resume);
  const id = resume.metadata.id;
  const pending = remoteTimers.get(id);
  if (pending) clearTimeout(pending);
  remoteTimers.delete(id);

  if (!isResumeDirty(resume)) return "unchanged";

  await waitResumePersistIdle(id);
  if (!isResumeDirty(resume)) return "unchanged";

  const ok = await runResumePersist(resume, "manual");
  return ok ? "saved" : "local-only";
}

export async function loadResumeList() {
  return listRemoteResumes();
}

export async function openResume(id: string): Promise<{
  resume: YizhiResume;
  source: "remote" | "local" | "local-newer";
} | null> {
  const local = readLocalResume(id);

  try {
    const remote = await readRemoteResume(id);
    if (remote) {
      if (local) {
        const localTime = Date.parse(local.metadata.updatedAt);
        const remoteTime = Date.parse(remote.metadata.updatedAt);
        if (
          Number.isFinite(localTime) &&
          Number.isFinite(remoteTime) &&
          localTime > remoteTime
        ) {
          return { resume: local, source: "local-newer" };
        }
      }
      writeLocalResume(remote);
      return { resume: remote, source: "remote" };
    }
  } catch {
    if (local) return { resume: local, source: "local" };
    throw new Error("这份简历读不出来");
  }

  if (local) return { resume: local, source: "local" };
  return null;
}

export async function createResume(templateId?: ResumeTemplateId) {
  const resume = blankResume(templateId);
  await saveRemoteResume(resume);
  markResumeOpened(resume);
  return resume;
}

export async function renameResume(id: string, title: string) {
  const name = title.trim().slice(0, 80) || "未命名";
  const resume = await readRemoteResume(id);
  if (!resume) return;
  const next: YizhiResume = {
    ...resume,
    metadata: {
      ...resume.metadata,
      title: name,
      updatedAt: new Date().toISOString(),
    },
  };
  await saveRemoteResume(next);
  markResumeOpened(next);
}

export async function deleteResume(id: string) {
  const pending = remoteTimers.get(id);
  if (pending) clearTimeout(pending);
  remoteTimers.delete(id);
  lastSavedSnapshot.delete(id);
  persistQueued.delete(id);
  removeLocalResume(id);
  await deleteRemoteResume(id);
}

/** 编辑区变更：空闲后写入服务端整份 JSON（与上次成功保存比 dirty） */
export function schedulePersist(resume: YizhiResume) {
  if (!isResumeDirty(resume)) return;
  const id = resume.metadata.id;
  const pending = remoteTimers.get(id);
  if (pending) clearTimeout(pending);
  remoteTimers.set(
    id,
    setTimeout(() => {
      remoteTimers.delete(id);
      void runResumePersist(resume);
    }, PERSIST_IDLE_MS),
  );
}

export function flushPersist(resume: YizhiResume) {
  const id = resume.metadata.id;
  writeLocalResume(resume);
  const pending = remoteTimers.get(id);
  if (pending) clearTimeout(pending);
  remoteTimers.delete(id);
  void runResumePersist(resume);
}
