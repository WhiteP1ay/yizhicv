import { mergeAttributes } from "@tiptap/core";
import Image from "@tiptap/extension-image";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ImageNodeView } from "@/components/editor/node-views/image-node-view";

function sharedImageAttributes(displayMode: "block" | "inline") {
  return {
    src: { default: null },
    alt: { default: "" },
    title: { default: "" },
    width: {
      default: null,
      parseHTML: (el: HTMLElement) =>
        el.getAttribute("width") || el.style.width || null,
      renderHTML: (attrs: Record<string, unknown>) =>
        attrs.width ? { width: attrs.width } : {},
    },
    stored: {
      default: false,
      parseHTML: (el: HTMLElement) => el.getAttribute("data-stored") === "true",
      renderHTML: (attrs: Record<string, unknown>) =>
        attrs.stored ? { "data-stored": "true" } : {},
    },
    blur: {
      default: false,
      parseHTML: (el: HTMLElement) => el.getAttribute("data-blur") === "true",
      renderHTML: (attrs: Record<string, unknown>) =>
        attrs.blur ? { "data-blur": "true" } : {},
    },
    displayMode: {
      default: displayMode,
      parseHTML: (el: HTMLElement) =>
        el.getAttribute("data-display") || displayMode,
      renderHTML: () => ({ "data-display": displayMode }),
    },
  };
}

function widthStyle(width: unknown): string {
  if (!width) return "";
  return `width: ${typeof width === "number" ? `${width}px` : String(width)};`;
}

/**
 * 块级图片扩展 (Block Image)：独占一行，支持左/中/右对齐、脱敏与宽度调整。
 */
export const ResumeBlockImage = Image.extend({
  name: "image",
  group: "block",
  inline: false,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      ...this.parent?.(),
      ...sharedImageAttributes("block"),
      alignment: {
        default: "center",
        parseHTML: (el) => el.getAttribute("data-alignment") || "center",
        renderHTML: (attrs) => ({
          "data-alignment": attrs.alignment || "center",
        }),
      },
    };
  },

  parseHTML() {
    return [
      { tag: 'img[data-display="block"]' },
      { tag: "img:not([data-display='inline'])" },
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView);
  },

  renderHTML({ HTMLAttributes }) {
    const alignment = HTMLAttributes["data-alignment"] || "center";
    const marginStyle =
      alignment === "left"
        ? "margin: 0.5rem auto 0.5rem 0;"
        : alignment === "right"
          ? "margin: 0.5rem 0 0.5rem auto;"
          : "margin: 0.5rem auto;";

    return [
      "img",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        "data-display": "block",
        class:
          "cv-image-block rounded-xs cursor-pointer transition-shadow hover:ring-2 hover:ring-blue-400/50",
        style: `display: block; max-width: 100%; height: auto; ${marginStyle} ${widthStyle(HTMLAttributes.width)}`,
      }),
    ];
  },
}).configure({
  inline: false,
  allowBase64: false,
});

/**
 * 行内图片扩展 (Inline Image)：嵌入文字行内，与段落或列表并排混排。
 */
export const ResumeInlineImage = Image.extend({
  name: "inlineImage",
  group: "inline",
  inline: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      ...this.parent?.(),
      ...sharedImageAttributes("inline"),
    };
  },

  parseHTML() {
    return [{ tag: 'img[data-display="inline"]' }];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView);
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "img",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        "data-display": "inline",
        class:
          "cv-image-inline rounded-xs cursor-pointer align-middle transition-shadow hover:ring-2 hover:ring-blue-400/50",
        style: `display: inline-block; vertical-align: middle; max-width: 100%; height: auto; margin: 0 2px; ${widthStyle(HTMLAttributes.width)}`,
      }),
    ];
  },
}).configure({
  inline: true,
  allowBase64: false,
});
