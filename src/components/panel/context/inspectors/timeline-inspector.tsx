"use client";

import type { Editor } from "@tiptap/react";
import { GitCommitVertical, Trash2, Unlink } from "lucide-react";
import type React from "react";
import type {
  TimelineCardStyle,
  TimelineLineStyle,
  TimelineMarkerStyle,
} from "@/components/editor/extensions/timeline";
import { ColorPickerPalette } from "@/components/panel/color-picker-palette";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";

export const TimelineSettingsBlock: React.FC<{
  editor: Editor;
}> = ({ editor }) => {
  if (!editor.isActive("timeline")) return null;

  const attrs = editor.getAttributes("timeline");
  const marker: TimelineMarkerStyle =
    attrs.marker === "number" || attrs.marker === "ring" ? attrs.marker : "dot";
  const line: TimelineLineStyle =
    attrs.line === "solid" || attrs.line === "none" ? attrs.line : "dashed";
  const card: TimelineCardStyle =
    attrs.card === "none" || attrs.card === "tint" ? attrs.card : "white";
  const color = typeof attrs.color === "string" ? attrs.color : "";

  return (
    <div className="space-y-2.5 rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
        <GitCommitVertical className="size-3.5 text-slate-500" />
        <span>当前时间线</span>
      </div>

      <div className="space-y-1">
        <span className="text-[11px] font-medium text-slate-600">节点标记</span>
        <SegmentedControl
          columns={3}
          size="xs"
          value={marker}
          options={[
            { value: "dot", label: "圆点" },
            { value: "number", label: "数字" },
            { value: "ring", label: "空心环" },
          ]}
          onValueChange={(next) =>
            editor
              .chain()
              .focus()
              .updateTimelineAttrs({ marker: next as TimelineMarkerStyle })
              .run()
          }
        />
      </div>

      <div className="space-y-1">
        <span className="text-[11px] font-medium text-slate-600">连线样式</span>
        <SegmentedControl
          columns={3}
          size="xs"
          value={line}
          options={[
            { value: "dashed", label: "虚线" },
            { value: "solid", label: "实线" },
            { value: "none", label: "无" },
          ]}
          onValueChange={(next) =>
            editor
              .chain()
              .focus()
              .updateTimelineAttrs({ line: next as TimelineLineStyle })
              .run()
          }
        />
      </div>

      <div className="space-y-1">
        <span className="text-[11px] font-medium text-slate-600">卡片外观</span>
        <SegmentedControl
          columns={3}
          size="xs"
          value={card}
          options={[
            { value: "none", label: "无框" },
            { value: "white", label: "白底卡" },
            { value: "tint", label: "浅底卡" },
          ]}
          onValueChange={(next) =>
            editor
              .chain()
              .focus()
              .updateTimelineAttrs({ card: next as TimelineCardStyle })
              .run()
          }
        />
      </div>

      <ColorPickerPalette
        label="时间线颜色"
        value={color}
        onChange={(next) =>
          editor.chain().focus().updateTimelineAttrs({ color: next }).run()
        }
        onReset={
          color
            ? () =>
                editor.chain().focus().updateTimelineAttrs({ color: "" }).run()
            : undefined
        }
        defaultLabel="跟随主题"
      />

      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
        <Button
          type="button"
          variant="outline"
          size="xs"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().unwrapTimeline().run()}
          className="h-7 gap-1 text-[11px] text-slate-600 hover:text-slate-900 cursor-pointer"
          title="移除时间线外框，完整保留里面的文字内容"
        >
          <Unlink className="size-3" />
          <span>取消时间线</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="xs"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().deleteTimeline().run()}
          className="h-7 gap-1 text-[11px] text-rose-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
          title="删除整组时间线及其内容"
        >
          <Trash2 className="size-3" />
          <span>删除整组</span>
        </Button>
      </div>
    </div>
  );
};
