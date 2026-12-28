import { mergeAttributes, Node } from "@tiptap/core";
import { sanitizeInlineStyle } from "@/lib/shared/sanitize-html";

function cleanStyle(raw: string | null): string | null {
  const cleaned = sanitizeInlineStyle(raw);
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
        parseHTML: (element) => cleanStyle(element.getAttribute("style")),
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
          const dataType = node.getAttribute("data-type");
          if (
            dataType === "skill-bar" ||
            dataType === "timeline" ||
            dataType === "timeline-item"
          ) {
            return false;
          }
          if (node.classList.contains("cv-skill-bar")) return false;
          if (node.classList.contains("cv-skill-bar-track")) return false;
          if (node.classList.contains("cv-skill-bar-fill")) return false;
          if (node.classList.contains("cv-timeline")) return false;
          if (node.classList.contains("cv-timeline-item")) return false;

          const className = (node.getAttribute("class") || "").trim();
          const style = cleanStyle(node.getAttribute("style"));
          const box = node.getAttribute("data-box");
          const variant = node.getAttribute("data-variant");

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
});
