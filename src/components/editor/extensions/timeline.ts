import { mergeAttributes, Node } from "@tiptap/core";
import { Fragment } from "@tiptap/pm/model";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { TimelineItemNodeView } from "@/components/editor/node-views/timeline-item-node-view";

export type TimelineMarkerStyle = "dot" | "number" | "ring";
export type TimelineLineStyle = "dashed" | "solid" | "none";
export type TimelineCardStyle = "none" | "white" | "tint";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    timeline: {
      insertTimeline: (attrs?: {
        marker?: TimelineMarkerStyle;
        line?: TimelineLineStyle;
        card?: TimelineCardStyle;
        color?: string;
      }) => ReturnType;
      updateTimelineAttrs: (patch: {
        marker?: TimelineMarkerStyle;
        line?: TimelineLineStyle;
        card?: TimelineCardStyle;
        color?: string;
      }) => ReturnType;
      unwrapTimeline: () => ReturnType;
      deleteTimeline: () => ReturnType;
    };
  }
}

function findEnclosingTimeline(state: {
  selection: {
    $from: {
      depth: number;
      node: (d: number) => {
        type: { name: string };
        nodeSize: number;
        attrs: Record<string, unknown>;
        forEach: (cb: (child: { content: Fragment }) => void) => void;
      };
      before: (d: number) => number;
    };
  };
}) {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth >= 0; depth -= 1) {
    const node = $from.node(depth);
    if (node.type.name === "timeline") {
      return { node, pos: $from.before(depth), depth };
    }
  }
  return null;
}

/**
 * 原生可编辑时间线容器节点：
 * - 支持圆点 / 自动数字序号 / 空心环 3 种节点标记
 * - 支持虚线 / 实线 / 无连线
 * - 支持无框极简 / 白底投影卡片 / 浅主题底卡片 3 种条目外观
 * - 支持一键拆壳（保留所有内部文字）或整组删除
 */
export const Timeline = Node.create({
  name: "timeline",
  group: "block",
  content: "timelineItem+",
  defining: true,

  addAttributes() {
    return {
      marker: {
        default: "dot" as TimelineMarkerStyle,
        parseHTML: (el) => {
          const val = el.getAttribute("data-marker");
          return val === "number" || val === "ring" ? val : "dot";
        },
        renderHTML: (attrs) => ({
          "data-marker": attrs.marker || "dot",
        }),
      },
      line: {
        default: "dashed" as TimelineLineStyle,
        parseHTML: (el) => {
          const val = el.getAttribute("data-line");
          return val === "solid" || val === "none" ? val : "dashed";
        },
        renderHTML: (attrs) => ({
          "data-line": attrs.line || "dashed",
        }),
      },
      card: {
        default: "white" as TimelineCardStyle,
        parseHTML: (el) => {
          const val = el.getAttribute("data-card");
          return val === "none" || val === "tint" ? val : "white";
        },
        renderHTML: (attrs) => ({
          "data-card": attrs.card || "white",
        }),
      },
      color: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-color") || "",
        renderHTML: (attrs) =>
          attrs.color
            ? {
                "data-color": attrs.color,
                style: `--cv-tl-color:${attrs.color}`,
              }
            : { "data-color": "" },
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="timeline"]', priority: 60 }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "timeline",
        class: "cv-timeline",
      }),
      0,
    ];
  },

  addCommands() {
    return {
      insertTimeline:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({
            type: "timeline",
            attrs: {
              marker: attrs?.marker ?? "number",
              line: attrs?.line ?? "dashed",
              card: attrs?.card ?? "white",
              color: attrs?.color ?? "",
            },
            content: [
              {
                type: "timelineItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        marks: [{ type: "bold" }],
                        text: "公司或项目名称 · 担任角色",
                      },
                      { type: "text", text: "（2023.06 - 至今）" },
                    ],
                  },
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "在此输入核心职责与量化成果，支持列表与左右布局。",
                      },
                    ],
                  },
                ],
              },
              {
                type: "timelineItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        marks: [{ type: "bold" }],
                        text: "上一段经历 · 担任角色",
                      },
                      { type: "text", text: "（2021.07 - 2023.05）" },
                    ],
                  },
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "悬停左侧可随时新增或删除时间线条目。",
                      },
                    ],
                  },
                ],
              },
            ],
          }),

      updateTimelineAttrs:
        (patch) =>
        ({ state, dispatch }) => {
          const found = findEnclosingTimeline(state);
          if (!found) return false;
          if (dispatch) {
            const tr = state.tr.setNodeMarkup(found.pos, undefined, {
              ...found.node.attrs,
              ...patch,
            });
            dispatch(tr);
          }
          return true;
        },

      unwrapTimeline:
        () =>
        ({ state, dispatch }) => {
          const found = findEnclosingTimeline(state);
          if (!found) return false;
          let combined = Fragment.empty;
          found.node.forEach((item) => {
            combined = combined.append(item.content);
          });
          if (dispatch) {
            const tr = state.tr.replaceWith(
              found.pos,
              found.pos + found.node.nodeSize,
              combined,
            );
            dispatch(tr);
          }
          return true;
        },

      deleteTimeline:
        () =>
        ({ state, dispatch }) => {
          const found = findEnclosingTimeline(state);
          if (!found) return false;
          if (dispatch) {
            const tr = state.tr.delete(
              found.pos,
              found.pos + found.node.nodeSize,
            );
            dispatch(tr);
          }
          return true;
        },
    };
  },
});

export const TimelineItem = Node.create({
  name: "timelineItem",
  content: "block+",
  defining: true,

  addNodeView() {
    return ReactNodeViewRenderer(TimelineItemNodeView);
  },

  parseHTML() {
    return [{ tag: 'div[data-type="timeline-item"]', priority: 60 }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "timeline-item",
        class: "cv-timeline-item",
      }),
      0,
    ];
  },
});
