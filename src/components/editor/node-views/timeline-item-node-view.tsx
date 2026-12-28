"use client";

import {
  NodeViewContent,
  type NodeViewProps,
  NodeViewWrapper,
} from "@tiptap/react";
import { Plus, Trash2 } from "lucide-react";
import type React from "react";

export const TimelineItemNodeView: React.FC<NodeViewProps> = ({
  editor,
  getPos,
  node,
}) => {
  const handleAddAfter = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const pos = typeof getPos === "function" ? getPos() : undefined;
    if (typeof pos !== "number" || editor.isDestroyed) return;
    const insertPos = pos + node.nodeSize;
    editor
      .chain()
      .focus()
      .insertContentAt(insertPos, {
        type: "timelineItem",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "输入新的时间线条目内容…" }],
          },
        ],
      })
      .setTextSelection(insertPos + 2)
      .run();
  };

  const handleDeleteItem = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const pos = typeof getPos === "function" ? getPos() : undefined;
    if (typeof pos !== "number" || editor.isDestroyed) return;
    const resolved = editor.state.doc.resolve(pos);
    const parent = resolved.parent;
    if (parent.type.name === "timeline" && parent.childCount <= 1) {
      // 只剩最后一条时，直接删掉整组时间线
      const parentPos = resolved.before(resolved.depth);
      const tr = editor.state.tr.delete(parentPos, parentPos + parent.nodeSize);
      editor.view.dispatch(tr);
      return;
    }
    const tr = editor.state.tr.delete(pos, pos + node.nodeSize);
    editor.view.dispatch(tr);
  };

  return (
    <NodeViewWrapper
      as="div"
      className="cv-timeline-item"
      data-type="timeline-item"
    >
      <div
        contentEditable={false}
        className="cv-timeline-rail"
        aria-hidden="true"
      >
        <span className="cv-timeline-marker" />
        <span className="cv-timeline-line" />
      </div>

      <div
        contentEditable={false}
        className="cv-timeline-item-actions no-print"
      >
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={handleAddAfter}
          title="在下方新增一条"
          className="cv-timeline-action-btn"
        >
          <Plus className="size-3" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={handleDeleteItem}
          title="删除此条"
          className="cv-timeline-action-btn is-danger"
        >
          <Trash2 className="size-3" />
        </button>
      </div>

      <NodeViewContent className="cv-timeline-body" />
    </NodeViewWrapper>
  );
};
