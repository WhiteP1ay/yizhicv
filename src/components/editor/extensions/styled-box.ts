import { mergeAttributes, Node } from "@tiptap/core";

export interface StyledBoxAttrs {
  className?: string;
  style?: string;
  box?: string;
  variant?: string;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    styledBox: {
      /** 插入或包裹一个带 class / data-box / style 的无损 div 容器（供 AI 与自定义模板使用） */
      insertStyledBox: (attrs?: StyledBoxAttrs) => ReturnType;
      /** 解除当前光标所在的 StyledBox 容器包裹，保留内部内容 */
      unwrapStyledBox: () => ReturnType;
    };
  }
}

function sanitizeInlineStyle(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/url\s*\([^)]*\)/gi, "")
    .replace(/expression\s*\([^)]*\)/gi, "")
    .trim();
  return cleaned || null;
}

/**
 * 无损 div 块级容器扩展（底层 AI-Native 排版机制）：
 * 完整保留 div 的 class、style、data-box 与 data-variant，
 * 配合 customCss 可构建卡片框、时间轴、多列布局、装饰区等任意块级效果，
 * 同时内部段落、标题、列表、图标与技能条全部保持原生可编辑。
 */
export const StyledBox = Node.create({
  name: "styledBox",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      className: {
        default: null,
        parseHTML: (element) => element.getAttribute("class") || null,
        renderHTML: (attrs) =>
          attrs.className ? { class: attrs.className } : {},
      },
      style: {
        default: null,
        parseHTML: (element) =>
          sanitizeInlineStyle(element.getAttribute("style")),
        renderHTML: (attrs) => (attrs.style ? { style: attrs.style } : {}),
      },
      box: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-box") || null,
        renderHTML: (attrs) => (attrs.box ? { "data-box": attrs.box } : {}),
      },
      variant: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-variant") || null,
        renderHTML: (attrs) =>
          attrs.variant ? { "data-variant": attrs.variant } : {},
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div",
        priority: 40,
        getAttrs: (node) => {
          if (!(node instanceof HTMLElement)) return false;
          // 跳过已有专用节点扩展的 div
          if (node.getAttribute("data-type") === "skill-bar") return false;
          if (node.classList.contains("cv-skill-bar")) return false;
          if (node.classList.contains("cv-skill-bar-track")) return false;
          if (node.classList.contains("cv-skill-bar-fill")) return false;

          const className = (node.getAttribute("class") || "").trim();
          const style = sanitizeInlineStyle(node.getAttribute("style"));
          const box = node.getAttribute("data-box");
          const variant = node.getAttribute("data-variant");

          // 跳过历史默认模板里仅用于外包占位、无实际外观的 cv-section-block 壳子
          if (
            !box &&
            !variant &&
            !style &&
            (className === "" ||
              className === "cv-section-block" ||
              className === "cv-section-block mb-4")
          ) {
            return false;
          }

          return {
            className: className || null,
            style,
            box,
            variant,
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes), 0];
  },

  addCommands() {
    return {
      insertStyledBox:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: {
              className: attrs?.className ?? null,
              style: sanitizeInlineStyle(attrs?.style ?? null),
              box: attrs?.box ?? "card",
              variant: attrs?.variant ?? null,
            },
            content: [{ type: "paragraph" }],
          }),
      unwrapStyledBox:
        () =>
        ({ commands }) =>
          commands.lift(this.name),
    };
  },
});
