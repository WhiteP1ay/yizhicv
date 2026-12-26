import { Mark, mergeAttributes } from "@tiptap/core";

export interface StyledSpanAttrs {
  className?: string;
  style?: string;
  span?: string;
  badge?: string;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    styledSpan: {
      /** 给选中文本套用带 class / data-badge / data-span / style 的无损行内 span */
      setStyledSpan: (attrs: StyledSpanAttrs) => ReturnType;
      /** 移除选中文本的 StyledSpan 标记 */
      unsetStyledSpan: () => ReturnType;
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
 * 无损 span 行内标记扩展（底层 AI-Native 排版机制）：
 * 完整保留带 class / data-span / data-badge 的行内 span，
 * 不与 TextStyle（颜色/字号）、BlurMark（脱敏）、ResumeIcon（图标）冲突；
 * 配合 customCss 或内置 .cv-badge 可自由实现编号徽标、技能胶囊、强调标签等效果。
 */
export const StyledSpan = Mark.create({
  name: "styledSpan",
  inclusive: false,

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
      span: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-span") || null,
        renderHTML: (attrs) => (attrs.span ? { "data-span": attrs.span } : {}),
      },
      badge: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-badge") || null,
        renderHTML: (attrs) =>
          attrs.badge ? { "data-badge": attrs.badge } : {},
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "span",
        priority: 40,
        getAttrs: (node) => {
          if (!(node instanceof HTMLElement)) return false;
          // 跳过已有专用语义的 span（图标、脱敏、技能条内部标签）
          if (node.getAttribute("data-type") === "resume-icon") return false;
          if (
            node.getAttribute("data-blur") === "true" ||
            node.classList.contains("cv-blur-mark")
          ) {
            return false;
          }
          if (
            node.classList.contains("cv-skill-bar-label") ||
            node.classList.contains("cv-skill-bar-value")
          ) {
            return false;
          }

          const className = (node.getAttribute("class") || "").trim();
          const span = node.getAttribute("data-span");
          const badge = node.getAttribute("data-badge");

          // 仅匹配显式带 class / data-span / data-badge 的 span，避免抢占纯 TextStyle span
          if (!className && !span && !badge) return false;

          return {
            className: className || null,
            style: sanitizeInlineStyle(node.getAttribute("style")),
            span,
            badge,
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },

  addCommands() {
    return {
      setStyledSpan:
        (attrs) =>
        ({ commands }) =>
          commands.setMark(this.name, {
            className: attrs.className ?? null,
            style: sanitizeInlineStyle(attrs.style ?? null),
            span: attrs.span ?? null,
            badge: attrs.badge ?? null,
          }),
      unsetStyledSpan:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});
