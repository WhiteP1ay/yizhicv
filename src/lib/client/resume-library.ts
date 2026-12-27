import "client-only";

import {
  createDebouncedPersister,
  type PersistPhaseEvent,
} from "@/lib/client/debounced-persister";
import {
  readLocalResume,
  removeLocalResume,
  writeLocalResume,
} from "@/lib/client/resume-local-cache";
import {
  deleteRemoteResume,
  listRemoteResumes,
  readRemoteResume,
  renameRemoteResume,
  saveRemoteResume,
} from "@/lib/client/resumes-remote";
import { blankResume } from "@/lib/shared/resume-document";
import type { ResumeTemplateId } from "@/lib/shared/resume-templates";
import type { YizhiResume } from "@/types/resume";

export type ResumePersistEvent = PersistPhaseEvent;
type ResumePersistListener = (event: ResumePersistEvent) => void;

const persistListeners = new Set<ResumePersistListener>();
let activeUserId = "";

function emitPersist(event: ResumePersistEvent) {
  for (const listener of persistListeners) {
    listener(event);
  }
}

export function setActiveResumeUser(userId: string) {
  activeUserId = userId;
}

export function subscribeResumePersist(listener: ResumePersistListener) {
  persistListeners.add(listener);
  return () => {
    persistListeners.delete(listener);
  };
}

/** 比较文档实质内容是否变化（排除 updatedAt 戳，避免仅时间戳变化被误判 dirty） */
function contentSnapshot(resume: YizhiResume) {
  const { updatedAt: _ignored, ...restMeta } = resume.metadata;
  return JSON.stringify({ ...resume, metadata: restMeta });
}

function stampNow(resume: YizhiResume): YizhiResume {
  return {
    ...resume,
    metadata: {
      ...resume.metadata,
      updatedAt: new Date().toISOString(),
    },
  };
}

const persister = createDebouncedPersister<YizhiResume>({
  idleMs: 2000,
  getId: (resume) => resume.metadata.id,
  snapshot: contentSnapshot,
  onBeforeSave: (resume) => {
    if (activeUserId) writeLocalResume(activeUserId, stampNow(resume));
  },
  save: (resume, options) => saveRemoteResume(stampNow(resume), options),
  onEvent: emitPersist,
});

export function isResumeRemoteDirty(resume: YizhiResume) {
  return persister.isDirty(resume);
}

/** 编辑区每次变更：先写本机 JSON（按 userId 隔离），再排队服务端 */
export function mirrorLocalResume(userId: string, resume: YizhiResume) {
  activeUserId = userId;
  writeLocalResume(userId, stampNow(resume));
}

/** 打开或从服务端载入后，对齐「已保存」快照（仅云端来源重置快照，离线来源保持 dirty 以便保存上云） */
export function markResumeOpened(
  userId: string,
  resume: YizhiResume,
  source: "remote" | "local" | "local-newer" = "remote",
) {
  activeUserId = userId;
  if (source === "remote") {
    persister.markSaved(resume);
  } else {
    persister.markDirty(resume.metadata.id);
  }
  writeLocalResume(userId, resume);
}

export type ResumeSaveOutcome = "saved" | "local-only" | "unchanged";

/** 手动保存 / ⌘S：本机立刻写入，并同步服务端 */
export async function saveResumeNow(
  resume: YizhiResume,
): Promise<ResumeSaveOutcome> {
  if (activeUserId) writeLocalResume(activeUserId, resume);
  if (!persister.isDirty(resume)) return "unchanged";
  const ok = await persister.flush(resume, { source: "manual" });
  return ok ? "saved" : "local-only";
}

export async function loadResumeList() {
  return listRemoteResumes();
}

export async function openResume(
  userId: string,
  id: string,
): Promise<{
  resume: YizhiResume;
  source: "remote" | "local" | "local-newer";
} | null> {
  activeUserId = userId;
  const local = readLocalResume(userId, id);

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
      writeLocalResume(userId, remote);
      return { resume: remote, source: "remote" };
    }
    // 云端明确返回 404（已被其他设备删除），清掉本机残留备份，绝不自动复活
    if (local) removeLocalResume(userId, id);
    return null;
  } catch {
    // 仅在网络或服务端异常时回落到本机备份
    if (local) return { resume: local, source: "local" };
    throw new Error("这份简历读不出来");
  }
}

export async function createResume(templateId?: ResumeTemplateId) {
  const resume = blankResume(templateId);
  await saveRemoteResume(resume);
  if (activeUserId) {
    markResumeOpened(activeUserId, resume, "remote");
  } else {
    persister.markSaved(resume);
  }
  return resume;
}

export async function renameResume(userId: string, id: string, title: string) {
  const updated = await renameRemoteResume(id, title);
  const local = readLocalResume(userId, id);
  if (local) {
    writeLocalResume(userId, {
      ...local,
      metadata: {
        ...local.metadata,
        title: updated.title,
        updatedAt: updated.updatedAt,
      },
    });
  }
}

export async function deleteResume(userId: string, id: string) {
  persister.forget(id);
  removeLocalResume(userId, id);
  await deleteRemoteResume(id);
}

export function schedulePersist(resume: YizhiResume) {
  persister.schedule(resume);
}

export function flushPersist(
  resume: YizhiResume,
  options?: { keepalive?: boolean },
): Promise<boolean> {
  return persister.flush(resume, options);
}

/** 站内路由跳转前调用：确保本机与云端均完成最新保存后再离开当前编辑页 */
export async function flushResumeBeforeNavigate(resume: YizhiResume) {
  await persister.flush(resume);
}
