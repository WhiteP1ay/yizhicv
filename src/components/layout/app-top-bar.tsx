"use client";

import { SiGithub } from "@icons-pack/react-simple-icons";
import {
  Check,
  Code2,
  Download,
  EyeOff,
  FileCode,
  FilePlus,
  Files,
  Images,
  Printer,
  Redo2,
  Save,
  Settings,
  Sliders,
  Sparkles,
  Terminal,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { useEffect, useState } from "react";
import { AccountMenu } from "@/components/layout/account-menu";
import { BrandLogo } from "@/components/layout/brand-logo";
import { InsertMenu } from "@/components/layout/insert-menu";
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from "@/components/ui/menubar";
import { Separator } from "@/components/ui/separator";
import { useResumeFileActions } from "@/hooks/use-resume-file-actions";
import { useResumeHistory } from "@/hooks/use-resume-history";
import { useResumeSave } from "@/hooks/use-resume-save";
import { useSettingsDialog } from "@/store/api-key-dialog";
import { useResumeStore } from "@/store/resume";

export const AppTopBar: React.FC = () => {
  const router = useRouter();
  const openSettings = useSettingsDialog((state) => state.openDialog);
  const [settingsShortcut, setSettingsShortcut] = useState("Ctrl+,");
  const { canUndo, canRedo, undo, redo, undoShortcut, redoShortcut } =
    useResumeHistory();
  const { save, saving, dirty, saveHint, saveShortcut } = useResumeSave();

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.userAgent)) {
      setSettingsShortcut("⌘,");
    }
  }, []);

  const {
    toggleJsonEditor,
    toggleBlurMode,
    setShowAiContent,
    setShowLayoutInspector,
    setImageTrayOpen,
    resume,
  } = useResumeStore();
  const {
    isJsonEditorEnabled,
    isBlurMode,
    showAiContent,
    showLayoutInspector,
    imageTrayOpen,
  } = resume.settings;

  const {
    fileInputRef,
    handleNew,
    handleClear,
    triggerImport,
    handleFileChange,
    exportPdf,
    exportJson,
  } = useResumeFileActions();

  return (
    <header className="no-print h-11 px-3 bg-white/95 backdrop-blur-md border-b border-slate-200 flex items-center justify-between z-30 select-none shadow-2xs">
      {/* 隐藏的文件上传 input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* 1. 左侧：品牌与菜单栏 */}
      <div className="flex items-center gap-1">
        <Menubar
          data-testid="top-menu-bar"
          className="h-auto border-none bg-transparent p-0 gap-0.5 shadow-none"
        >
          <MenubarMenu>
            <MenubarTrigger className="h-7 px-2 gap-1.5 text-xs font-bold rounded-md text-slate-900 tracking-tight hover:bg-slate-100 data-[state=open]:bg-slate-200 data-[state=open]:text-slate-900 cursor-pointer">
              <BrandLogo className="size-4.5" />
              <span>一纸简历</span>
            </MenubarTrigger>
            <MenubarContent className="min-w-44 text-xs">
              <MenubarItem
                onClick={() => router.push("/list")}
                className="text-xs gap-2 cursor-pointer"
              >
                <Files className="size-3.5 text-slate-500" />
                <span>我的简历</span>
              </MenubarItem>
              <MenubarItem
                onClick={() => openSettings()}
                className="text-xs gap-2 cursor-pointer"
                data-testid="api-key-menu"
              >
                <Settings className="size-3.5 text-slate-500" />
                <span>设置</span>
                <MenubarShortcut className="tracking-normal">
                  {settingsShortcut}
                </MenubarShortcut>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>

          <Separator
            orientation="vertical"
            className="h-3.5 mx-0.5 bg-slate-200"
          />

          {/* 文件菜单 */}
          <MenubarMenu>
            <MenubarTrigger className="h-7 px-2.5 text-xs font-medium rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 data-[state=open]:bg-slate-200 data-[state=open]:text-slate-900 cursor-pointer">
              文件
            </MenubarTrigger>
            <MenubarContent className="min-w-44 text-xs">
              <MenubarItem
                onClick={handleNew}
                className="text-xs gap-2 cursor-pointer"
              >
                <FilePlus className="size-3.5 text-slate-500" />
                <span>新建</span>
              </MenubarItem>

              <MenubarItem
                disabled={saving}
                onClick={() => void save()}
                className="text-xs gap-2 cursor-pointer"
                data-testid="resume-save"
              >
                <Save className="size-3.5 text-slate-500" />
                <span>{saving ? "保存中…" : dirty ? "保存…" : "已保存"}</span>
                <MenubarShortcut className="tracking-normal">
                  {saveShortcut}
                </MenubarShortcut>
              </MenubarItem>

              <MenubarItem
                onClick={handleClear}
                className="text-xs gap-2 cursor-pointer text-slate-700 focus:text-red-600 focus:bg-red-50"
              >
                <Trash2 className="size-3.5 text-slate-400 group-focus/menubar-item:text-red-500" />
                <span>清空</span>
              </MenubarItem>

              <MenubarSeparator />

              <MenubarItem
                onClick={triggerImport}
                className="text-xs gap-2 cursor-pointer"
              >
                <Upload className="size-3.5 text-slate-500" />
                <span>导入 JSON</span>
              </MenubarItem>

              <MenubarSeparator />

              <MenubarSub>
                <MenubarSubTrigger className="text-xs gap-2 cursor-pointer">
                  <Download className="size-3.5 text-slate-500" />
                  <span>导出</span>
                </MenubarSubTrigger>
                <MenubarSubContent className="min-w-36 text-xs">
                  <MenubarItem
                    onClick={exportPdf}
                    className="text-xs gap-2 cursor-pointer"
                  >
                    <Printer className="size-3.5 text-slate-500" />
                    <span>导出 PDF</span>
                  </MenubarItem>
                  <MenubarItem
                    onClick={exportJson}
                    className="text-xs gap-2 cursor-pointer"
                  >
                    <FileCode className="size-3.5 text-slate-500" />
                    <span>导出 JSON</span>
                  </MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
            </MenubarContent>
          </MenubarMenu>

          {/* 编辑菜单 */}
          <MenubarMenu>
            <MenubarTrigger className="h-7 px-2.5 text-xs font-medium rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 data-[state=open]:bg-slate-200 data-[state=open]:text-slate-900 cursor-pointer">
              编辑
            </MenubarTrigger>
            <MenubarContent className="min-w-48 text-xs">
              <MenubarItem
                disabled={!canUndo}
                onClick={undo}
                className="text-xs gap-2 cursor-pointer"
              >
                <Undo2 className="size-3.5 text-slate-500" />
                <span>撤销</span>
                <MenubarShortcut>{undoShortcut}</MenubarShortcut>
              </MenubarItem>

              <MenubarItem
                disabled={!canRedo}
                onClick={redo}
                className="text-xs gap-2 cursor-pointer"
              >
                <Redo2 className="size-3.5 text-slate-500" />
                <span>重做</span>
                <MenubarShortcut>{redoShortcut}</MenubarShortcut>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>

          {/* 插入菜单 */}
          <InsertMenu />

          {/* 显示菜单 */}
          <MenubarMenu>
            <MenubarTrigger className="h-7 px-2.5 text-xs font-medium rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 data-[state=open]:bg-slate-200 data-[state=open]:text-slate-900 cursor-pointer">
              显示
            </MenubarTrigger>
            <MenubarContent className="min-w-48 text-xs">
              <MenubarCheckboxItem
                checked={showLayoutInspector !== false}
                onCheckedChange={(checked) => setShowLayoutInspector(checked)}
                className="text-xs cursor-pointer"
                data-testid="show-layout-inspector"
              >
                <Sliders className="size-3.5 text-slate-500 mr-1" />
                <span>版面</span>
              </MenubarCheckboxItem>
              <MenubarCheckboxItem
                checked={showAiContent !== false}
                onCheckedChange={(checked) => setShowAiContent(checked)}
                className="text-xs cursor-pointer"
                data-testid="show-ai-content"
              >
                <Sparkles className="size-3.5 text-slate-500 mr-1" />
                <span>显示AI内容</span>
              </MenubarCheckboxItem>
              <MenubarCheckboxItem
                checked={imageTrayOpen}
                onCheckedChange={(checked) => setImageTrayOpen(checked)}
                className="text-xs cursor-pointer"
              >
                <Images className="size-3.5 text-slate-500 mr-1" />
                <span>图片备选</span>
              </MenubarCheckboxItem>
              <MenubarSeparator />
              <MenubarCheckboxItem
                checked={isBlurMode}
                onCheckedChange={toggleBlurMode}
                className="text-xs cursor-pointer"
              >
                <EyeOff className="size-3.5 text-slate-500 mr-1" />
                <span>隐藏敏感内容</span>
              </MenubarCheckboxItem>
              <MenubarSub>
                <MenubarSubTrigger className="text-xs cursor-pointer">
                  {/* 复选项内容从 pl-7 起排，子菜单触发器只有 px-1.5，补上差值后图标与「隐藏敏感内容」左缘、行高中线一致 */}
                  <Terminal className="ml-[1.375rem] size-3.5 self-center text-slate-500 mr-1" />
                  <span>开发者</span>
                </MenubarSubTrigger>
                <MenubarSubContent className="min-w-40 text-xs">
                  <MenubarCheckboxItem
                    checked={isJsonEditorEnabled}
                    onCheckedChange={toggleJsonEditor}
                    className="text-xs cursor-pointer"
                  >
                    <Code2 className="size-3.5 text-slate-500 mr-1" />
                    <span>JSON 编辑</span>
                  </MenubarCheckboxItem>
                </MenubarSubContent>
              </MenubarSub>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      </div>

      {/* 2. 中间：纯净留白 */}
      <div />

      {/* 3. 右侧：保存轻提示、账号与 GitHub */}
      <div className="flex items-center gap-1.5">
        <span
          aria-live="polite"
          className={`mr-1 inline-flex items-center gap-1 text-[11px] text-slate-400 transition-opacity duration-300 ${
            saveHint === "idle"
              ? "opacity-0 pointer-events-none"
              : "opacity-100"
          }`}
        >
          {saveHint === "saving" ? (
            <span>保存中…</span>
          ) : saveHint === "saved" ? (
            <>
              <Check className="size-3 text-emerald-500" />
              <span>已自动保存</span>
            </>
          ) : saveHint === "local-only" ? (
            <span>已存本机</span>
          ) : null}
        </span>
        <AccountMenu />
        <a
          href="https://github.com/WhiteP1ay/yizhicv"
          target="_blank"
          rel="noopener noreferrer"
          className="h-7 w-7 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
          title="GitHub 开源仓库"
        >
          <SiGithub className="w-3.5 h-3.5" />
        </a>
      </div>
    </header>
  );
};
