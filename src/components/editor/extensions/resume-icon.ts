import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { IconNodeView } from "@/components/editor/node-views/icon-node-view";
import { getResumeIcon, type SvgElementSpec } from "@/lib/shared/resume-icons";

export type ResumeIconVariant = "plain" | "circle";

const SVG_TAGS = new Set<SvgElementSpec[0]>([
  "path",
  "circle",
  "rect",
  "line",
  "polygon",
  "polyline",
  "ellipse",
]);

const SVG_ATTRS = new Set([
  "d",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "width",
  "height",
  "points",
  "fill",
  "stroke",
  "stroke-width",
]);

function extractSvgElements(container: HTMLElement): SvgElementSpec[] | null {
  const svg = container.querySelector("svg");
  if (!svg) return null;
  const elements: SvgElementSpec[] = [];
  for (const child of Array.from(svg.children)) {
    const tag = child.tagName.toLowerCase() as SvgElementSpec[0];
    if (!SVG_TAGS.has(tag)) continue;
    const attrs: Record<string, string> = {};
    for (const attr of Array.from(child.attributes)) {
      if (SVG_ATTRS.has(attr.name)) {
        attrs[attr.name] = attr.value;
      }
    }
    elements.push([tag, attrs]);
  }
  return elements.length > 0 ? elements : null;
}

/**
 * 简历行内矢量小图标节点（兼容全量 2,000+ Lucide 图标）：
 * 将矢量路径随节点自包含存储，列表缩略图、公开分享页与 PDF 导出 100% 离线原样渲染。
 */
export const ResumeIcon = Node.create({
  name: "resumeIcon",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  draggable: true,

  addNodeView() {
    return ReactNodeViewRenderer(IconNodeView);
  },

  addAttributes() {
    return {
      name: {
        default: "sparkles",
        parseHTML: (element) => element.getAttribute("data-name") || "sparkles",
      },
      elements: {
        default: null,
        parseHTML: (element) => extractSvgElements(element),
        renderHTML: () => ({}),
      },
      size: {
        default: 14,
        parseHTML: (element) => {
          const raw = Number(element.getAttribute("data-size"));
          return Number.isFinite(raw) ? Math.max(10, Math.min(32, raw)) : 14;
        },
      },
      color: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-color") || "",
      },
      variant: {
        default: "plain",
        parseHTML: (element) =>
          element.getAttribute("data-variant") === "circle"
            ? "circle"
            : "plain",
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="resume-icon"]' }];
  },

  renderHTML({ node }) {
    const name = String(node.attrs.name || "sparkles");
    const rawElements: SvgElementSpec[] =
      Array.isArray(node.attrs.elements) && node.attrs.elements.length > 0
        ? (node.attrs.elements as SvgElementSpec[])
        : getResumeIcon(name).elements;
    const size = Math.max(
      10,
      Math.min(32, Number(node.attrs.size ?? 14) || 14),
    );
    const color = String(node.attrs.color || "");
    const variant = node.attrs.variant === "circle" ? "circle" : "plain";

    const svgChildren = rawElements
      .filter(([tag]) => SVG_TAGS.has(tag))
      .map(([tag, attrs]) => {
        const cleanAttrs: Record<string, string> = {};
        for (const [key, value] of Object.entries(attrs ?? {})) {
          if (SVG_ATTRS.has(key)) cleanAttrs[key] = String(value);
        }
        return [`http://www.w3.org/2000/svg ${tag}`, cleanAttrs] as [
          string,
          Record<string, string>,
        ];
      });

    return [
      "span",
      mergeAttributes({
        "data-type": "resume-icon",
        "data-name": name,
        "data-size": String(size),
        "data-color": color,
        "data-variant": variant,
        class: "cv-resume-icon",
        ...(color ? { style: `--cv-icon-color:${color}` } : {}),
      }),
      [
        "http://www.w3.org/2000/svg svg",
        {
          xmlns: "http://www.w3.org/2000/svg",
          width: String(size),
          height: String(size),
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": "2",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          "aria-hidden": "true",
        },
        ...svgChildren,
      ],
    ];
  },
});
