"use client";

import {
  BarChart3,
  Columns2,
  GitCommitVertical,
  Globe,
  Images,
  Minus,
  Shapes,
} from "lucide-react";
import dynamic from "next/dynamic";
import type React from "react";
import { useState } from "react";
import { toast } from "sonner";
import type { ResumeIconVariant } from "@/components/editor/extensions/resume-icon";
import { ImageLibraryDialog } from "@/components/panel/image-library-dialog";
import { ImageLinkDialog } from "@/components/panel/image-link-dialog";
import {
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarTrigger,
} from "@/components/ui/menubar";
import { insertAndSelectAtomNode } from "@/lib/client/editor-insert";
import { fileNameFromImageUrl } from "@/lib/shared/image-url";
import type { SvgElementSpec } from "@/lib/shared/resume-icons";
import { useActiveEditorStore } from "@/store/active-editor";
import { useImageTray } from "@/store/image-tray";
import { useWorkspaceStore } from "@/store/workspace";

const IconLibraryDialog = dynamic(
  () =>
    import("@/components/panel/icon-library-dialog").then(
      (mod) => mod.IconLibraryDialog,
    ),
  { ssr: false },
);

export const InsertMenu: React.FC = () => {
  const getEffectiveEditor = useActiveEditorStore(
    (state) => state.getEffectiveEditor,
  );
  const addToTray = useImageTray((state) => state.add);
  const setTrayOpen = useWorkspaceStore((state) => state.setImageTrayOpen);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [iconLibraryOpen, setIconLibraryOpen] = useState(false);
  const [iconVariant, setIconVariant] = useState<ResumeIconVariant>("plain");
  const [iconSize, setIconSize] = useState(14);

  const requireEditor = () => {
    const editor = getEffectiveEditor();
    if (!editor) {
      toast.error("未找到可编辑模块，请先在画布中点击一个内容模块");
      return null;
    }
    return editor;
  };

  const handleInsertSideLayout = () => {
    const editor = requireEditor();
    if (!editor) return;
    editor.chain().focus().insertSideLayout().run();
  };

  const handleInsertTimeline = () => {
    const editor = requireEditor();
    if (!editor) return;
    editor.chain().focus().insertTimeline().run();
  };

  const handleInsertDivider = () => {
    const editor = requireEditor();
    if (!editor) return;
    insertAndSelectAtomNode(editor, {
      type: "horizontalRule",
      attrs: { height: 1, color: "#e2e8f0" },
    });
  };

  const handleInsertSkillBar = () => {
    const editor = requireEditor();
    if (!editor) return;
    insertAndSelectAtomNode(editor, {
      type: "skillBar",
      attrs: { label: "专业技能", level: 80, color: "" },
    });
  };

  const handleSelectIcon = (icon: {
    name: string;
    elements: SvgElementSpec[];
  }) => {
    const editor = requireEditor();
    if (!editor) return;
    insertAndSelectAtomNode(editor, {
      type: "resumeIcon",
      attrs: {
        name: icon.name,
        elements: icon.elements,
        size: iconSize,
        color: "",
        variant: iconVariant,
      },
    });
  };

  return (
    <>
      <MenubarMenu>
        <MenubarTrigger
          data-testid="insert-menu-trigger"
          className="h-7 px-2.5 text-xs font-medium rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 data-[state=open]:bg-slate-200 data-[state=open]:text-slate-900 cursor-pointer"
        >
          插入
        </MenubarTrigger>
        <MenubarContent className="min-w-44 text-xs">
          <MenubarItem
            onClick={() => setLibraryOpen(true)}
            className="text-xs gap-2 cursor-pointer"
          >
            <Images className="size-3.5 text-slate-500" />
            <span>图片库</span>
          </MenubarItem>
          <MenubarItem
            onClick={() => setLinkOpen(true)}
            className="text-xs gap-2 cursor-pointer"
          >
            <Globe className="size-3.5 text-slate-500" />
            <span>网络图片</span>
          </MenubarItem>

          <MenubarSeparator />

          <MenubarItem
            onClick={handleInsertSideLayout}
            className="text-xs gap-2 cursor-pointer"
          >
            <Columns2 className="size-3.5 text-slate-500" />
            <span>左右布局</span>
          </MenubarItem>
          <MenubarItem
            onClick={handleInsertTimeline}
            className="text-xs gap-2 cursor-pointer"
          >
            <GitCommitVertical className="size-3.5 text-slate-500" />
            <span>时间线</span>
          </MenubarItem>
          <MenubarItem
            onClick={handleInsertDivider}
            className="text-xs gap-2 cursor-pointer"
          >
            <Minus className="size-3.5 text-slate-500" />
            <span>分割线</span>
          </MenubarItem>
          <MenubarItem
            onClick={handleInsertSkillBar}
            className="text-xs gap-2 cursor-pointer"
          >
            <BarChart3 className="size-3.5 text-slate-500" />
            <span>技能进度条</span>
          </MenubarItem>
          <MenubarItem
            onClick={() => setIconLibraryOpen(true)}
            className="text-xs gap-2 cursor-pointer"
          >
            <Shapes className="size-3.5 text-slate-500" />
            <span>小图标</span>
          </MenubarItem>
        </MenubarContent>
      </MenubarMenu>

      <ImageLinkDialog
        open={linkOpen}
        onOpenChange={setLinkOpen}
        onConfirm={(src) => {
          addToTray([
            {
              src,
              name: fileNameFromImageUrl(src),
              stored: false,
            },
          ]);
          setTrayOpen(true);
        }}
      />

      <ImageLibraryDialog open={libraryOpen} onOpenChange={setLibraryOpen} />

      {iconLibraryOpen ? (
        <IconLibraryDialog
          open={iconLibraryOpen}
          onOpenChange={setIconLibraryOpen}
          variant={iconVariant}
          size={iconSize}
          onVariantChange={setIconVariant}
          onSizeChange={setIconSize}
          onSelect={handleSelectIcon}
        />
      ) : null}
    </>
  );
};
