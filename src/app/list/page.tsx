"use client";

import { FileText, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Toaster, toast } from "sonner";
import { AccountMenu } from "@/components/layout/account-menu";
import { AuthGate } from "@/components/layout/auth-gate";
import { BrandLogo } from "@/components/layout/brand-logo";
import { LoginDialog } from "@/components/layout/login-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Loading } from "@/components/ui/loading";
import { useCurrentUser } from "@/hooks/use-current-user";
import {
  createResume,
  deleteResume,
  loadResumeList,
  renameResume,
} from "@/lib/client/resume-library";
import {
  type ResumeSummary,
  templatePreviewHtml,
} from "@/lib/shared/resume-document";
import {
  RESUME_TEMPLATES,
  type ResumeTemplateId,
} from "@/lib/shared/resume-templates";
import { confirmDialog } from "@/store/confirm-dialog";

function formatWhen(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function ResumeListPage() {
  const router = useRouter();
  const { status, user } = useCurrentUser();
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [ready, setReady] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const skipSave = useRef(false);
  const blockOpen = useRef(false);

  const reload = useCallback(async () => {
    const resumes = await loadResumeList();
    setResumes(resumes);
    return resumes;
  }, []);

  useEffect(() => {
    const release = () => {
      window.setTimeout(() => {
        blockOpen.current = false;
      }, 0);
    };
    window.addEventListener("pointerup", release);
    return () => window.removeEventListener("pointerup", release);
  }, []);

  useEffect(() => {
    if (status !== "ready" || !user) {
      setReady(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        await reload();
      } catch (error) {
        if (!cancelled) {
          toast.error(
            error instanceof Error ? error.message : "简历列表读不出来",
          );
          setResumes([]);
        }
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [reload, status, user]);

  const [creating, setCreating] = useState(false);
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);

  const create = async (templateId?: ResumeTemplateId) => {
    if (creating) return;
    setCreating(true);
    try {
      const resume = await createResume(templateId);
      setTemplateDialogOpen(false);
      router.push(`/app/${resume.metadata.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "简历暂时建不了");
    } finally {
      setCreating(false);
    }
  };

  const remove = async (resume: ResumeSummary) => {
    const ok = await confirmDialog({
      title: "删除简历",
      description: `「${resume.title}」会被删掉，此操作不可撤销。`,
      confirmLabel: "删除",
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteResume(resume.id);
      await reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "这份简历删不掉");
    }
  };

  const commitTitle = async (id: string) => {
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    const current = resumes.find((item) => item.id === id);
    const next = title.trim() || "未命名";
    setEditingId(null);
    if (!current || next === current.title) return;
    try {
      await renameResume(id, next);
      await reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "名字没有改成");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/80 px-6 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2">
          <BrandLogo className="size-6" />
          <span className="text-sm font-bold tracking-tight">一纸简历</span>
        </Link>
        <AccountMenu />
      </header>

      <AuthGate>
        <main className="flex flex-1 flex-col px-6 py-6">
          {!ready || resumes.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl bg-white">
              {!ready ? (
                <Loading />
              ) : (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <FileText />
                    </EmptyMedia>
                    <EmptyTitle>还没有简历</EmptyTitle>
                    <EmptyDescription>
                      新建一份，从空白页面开始写。
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button
                      type="button"
                      onClick={() => setTemplateDialogOpen(true)}
                    >
                      新建简历
                    </Button>
                  </EmptyContent>
                </Empty>
              )}
            </div>
          ) : (
            <div className="mx-auto grid w-full max-w-5xl grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
              {resumes.map((resume) => (
                <div key={resume.id} className="group">
                  <div className="relative transition duration-200 group-hover:-translate-y-1">
                    <button
                      type="button"
                      aria-label="删除"
                      className="absolute -top-2 -right-2 z-10 flex size-7 items-center justify-center rounded-full bg-white text-rose-500 opacity-0 shadow-sm ring-1 ring-slate-200 transition group-hover:opacity-100 hover:text-rose-600"
                      onClick={(event) => {
                        event.stopPropagation();
                        void remove(resume);
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                    <article
                      className="relative aspect-[210/297] cursor-pointer overflow-hidden rounded-sm bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/80 transition duration-200 group-hover:shadow-[0_12px_24px_rgba(15,23,42,0.12)]"
                      style={{ containerType: "inline-size" }}
                      onMouseDown={() => {
                        if (editingId !== resume.id) return;
                        blockOpen.current = true;
                      }}
                      onClick={() => {
                        if (blockOpen.current) {
                          blockOpen.current = false;
                          return;
                        }
                        router.push(`/app/${resume.id}`);
                      }}
                      onKeyDown={(event) => {
                        if (event.target !== event.currentTarget) return;
                        if (event.key === "Enter") {
                          router.push(`/app/${resume.id}`);
                        }
                      }}
                    >
                      {resume.preview.customCss ? (
                        <style>{`[data-preview-id="${resume.id}"] { ${resume.preview.customCss} }`}</style>
                      ) : null}
                      <div
                        data-preview-id={resume.id}
                        data-heading-style={
                          resume.preview.headingStyle ?? "plain"
                        }
                        className={`cv-sheet pointer-events-none absolute top-0 left-0 flex flex-col h-[1123px] w-[794px] origin-top-left text-slate-800 ${
                          resume.preview.fontFamily === "serif"
                            ? "font-serif"
                            : resume.preview.fontFamily === "mono"
                              ? "font-mono"
                              : "font-sans"
                        } ${resume.preview.blur ? "cv-preview-blur" : ""}`}
                        style={{
                          transform: "scale(calc(100cqw / 794px))",
                          padding: `${resume.preview.pagePadding}mm`,
                          fontSize: `${resume.preview.fontSize}pt`,
                          lineHeight: resume.preview.lineHeight,
                          ["--cv-theme" as string]: resume.preview.themeColor,
                          ["--cv-page-padding" as string]: `${resume.preview.pagePadding}mm`,
                          ["--cv-line-height" as string]: String(
                            resume.preview.lineHeight,
                          ),
                          ["--cv-gap" as string]: `${resume.preview.sectionGap}px`,
                        }}
                        dangerouslySetInnerHTML={{
                          __html: resume.preview.html,
                        }}
                      />
                      {resume.preview.pageCount > 1 ? (
                        <span className="pointer-events-none absolute right-2 bottom-2 rounded-md bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                          {resume.preview.pageCount} 页
                        </span>
                      ) : null}
                    </article>
                  </div>
                  <div className="mt-2">
                    {editingId === resume.id ? (
                      <Input
                        value={title}
                        maxLength={80}
                        autoFocus
                        className="h-7"
                        onChange={(event) => setTitle(event.target.value)}
                        onBlur={() => void commitTitle(resume.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.currentTarget.blur();
                          }
                          if (event.key === "Escape") {
                            skipSave.current = true;
                            setEditingId(null);
                          }
                        }}
                      />
                    ) : (
                      <div className="group/title flex min-w-0 items-center gap-1">
                        <h2 className="truncate text-sm font-medium">
                          {resume.title}
                        </h2>
                        <button
                          type="button"
                          aria-label="改名"
                          className="shrink-0 text-slate-400 opacity-0 hover:text-slate-700 group-hover/title:opacity-100"
                          onClick={() => {
                            setEditingId(resume.id);
                            setTitle(resume.title);
                          }}
                        >
                          <Pencil className="size-3" />
                        </button>
                      </div>
                    )}
                    <p className="mt-1 text-[11px] text-slate-400">
                      创建 {formatWhen(resume.createdAt)}
                      <span className="mx-1.5">·</span>
                      修改 {formatWhen(resume.updatedAt)}
                    </p>
                  </div>
                </div>
              ))}

              {/* 新建简历卡片入口 */}
              <div>
                <button
                  type="button"
                  disabled={creating}
                  onClick={() => setTemplateDialogOpen(true)}
                  className="group flex aspect-[210/297] w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-sm border border-dashed border-slate-300/90 bg-white/50 text-slate-500 transition duration-200 hover:-translate-y-1 hover:border-slate-400 hover:bg-white hover:text-slate-900 hover:shadow-[0_12px_24px_rgba(15,23,42,0.08)] disabled:pointer-events-none disabled:opacity-60"
                >
                  <span className="flex size-10 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition duration-200 group-hover:bg-slate-900 group-hover:text-white">
                    <Plus className="size-5" />
                  </span>
                  <span className="text-xs font-medium tracking-tight">
                    {creating ? "loading" : "新建简历"}
                  </span>
                </button>
              </div>
            </div>
          )}
        </main>
      </AuthGate>

      <Dialog
        open={templateDialogOpen}
        onOpenChange={(next) => {
          if (!creating) setTemplateDialogOpen(next);
        }}
      >
        <DialogContent
          showCloseButton
          className="sm:max-w-3xl gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl"
        >
          <DialogHeader className="gap-1">
            <DialogTitle className="text-base font-semibold text-slate-950">
              选择简历模板
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              选一套起点模板，进入编辑器后所有主题色、标题风格与分栏布局仍可自由调整
            </DialogDescription>
          </DialogHeader>

          {templateDialogOpen ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {RESUME_TEMPLATES.map((template) => {
                const previewHtml = templatePreviewHtml(template);
                return (
                  <button
                    key={template.id}
                    type="button"
                    disabled={creating}
                    onClick={() => void create(template.id)}
                    className="group flex flex-col text-left cursor-pointer disabled:pointer-events-none disabled:opacity-60"
                  >
                    <div
                      className="relative aspect-[210/297] w-full overflow-hidden rounded-md bg-white shadow-xs ring-1 ring-slate-200 transition duration-200 group-hover:-translate-y-1 group-hover:ring-slate-900/40 group-hover:shadow-md"
                      style={{ containerType: "inline-size" }}
                    >
                      {template.customCss ? (
                        <style>{`[data-template-preview="${template.id}"] { ${template.customCss} }`}</style>
                      ) : null}
                      <div
                        data-template-preview={template.id}
                        data-heading-style={template.headingStyle}
                        className="cv-sheet pointer-events-none absolute top-0 left-0 flex flex-col h-[1123px] w-[794px] origin-top-left font-sans text-slate-800"
                        style={{
                          transform: "scale(calc(100cqw / 794px))",
                          padding: `${template.pagePadding}mm`,
                          fontSize: `${template.fontSize}pt`,
                          lineHeight: template.lineHeight,
                          ["--cv-theme" as string]: template.themeColor,
                          ["--cv-page-padding" as string]: `${template.pagePadding}mm`,
                          ["--cv-line-height" as string]: String(
                            template.lineHeight,
                          ),
                          ["--cv-gap" as string]: `${template.sectionGap}px`,
                        }}
                        dangerouslySetInnerHTML={{ __html: previewHtml }}
                      />
                    </div>
                    <div className="mt-2 flex items-center gap-1.5">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: template.themeColor }}
                      />
                      <span className="truncate text-xs font-medium text-slate-900">
                        {template.name}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500">
                      {template.description}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <LoginDialog />
      <ConfirmDialog />
      <Toaster position="top-center" richColors />
    </div>
  );
}
