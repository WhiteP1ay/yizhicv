"use client";

import type { Editor } from "@tiptap/react";
import { useActiveEditorStore } from "@/store/active-editor";

interface AtomNodeSpec {
  type: "horizontalRule" | "skillBar" | "resumeIcon";
  attrs: Record<string, unknown>;
}

/**
 * 在目标编辑器中插入原子节点（分割线 / 技能条 / 小图标），并尝试选中刚插入的节点，
 * 以便画布右侧上下文检查器立即展示该元素的专属配置。
 */
export function insertAndSelectAtomNode(
  editor: Editor,
  nodeSpec: AtomNodeSpec,
): void {
  const isAlreadyOnAtom =
    editor.isActive("horizontalRule") ||
    editor.isActive("skillBar") ||
    editor.isActive("resumeIcon");

  if (isAlreadyOnAtom) {
    const { to } = editor.state.selection;
    editor.chain().focus().setTextSelection(to).insertContent(nodeSpec).run();
  } else {
    editor.chain().focus().insertContent(nodeSpec).run();
  }

  const { state } = editor;
  const { $from } = state.selection;

  if ($from.nodeBefore?.type.name === nodeSpec.type) {
    const nodePos = $from.pos - $from.nodeBefore.nodeSize;
    editor.commands.setNodeSelection(nodePos);
  } else {
    for (let offset = 1; offset <= 4; offset++) {
      const candidatePos = $from.pos - offset;
      if (candidatePos < 0) break;
      const node = state.doc.nodeAt(candidatePos);
      if (node?.type.name === nodeSpec.type) {
        editor.commands.setNodeSelection(candidatePos);
        break;
      }
    }
  }

  const store = useActiveEditorStore.getState();
  const matchedSectionId =
    Object.entries(store.editors).find(([, ed]) => ed === editor)?.[0] ??
    store.activeSectionId;
  store.setActiveEditor(editor, matchedSectionId);
  store.notifySelectionUpdate();
}
