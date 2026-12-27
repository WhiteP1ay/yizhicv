import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { SkillBarNodeView } from "@/components/editor/node-views/skill-bar-node-view";

export const SkillBar = Node.create({
  name: "skillBar",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addNodeView() {
    return ReactNodeViewRenderer(SkillBarNodeView);
  },

  addAttributes() {
    return {
      label: {
        default: "专业技能",
        parseHTML: (element) =>
          element.getAttribute("data-label") || "专业技能",
      },
      level: {
        default: 80,
        parseHTML: (element) => {
          const raw = Number(element.getAttribute("data-level"));
          return Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 80;
        },
      },
      color: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-color") || "",
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="skill-bar"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const label = String(HTMLAttributes.label || "专业技能");
    const level = Math.max(
      0,
      Math.min(100, Number(HTMLAttributes.level ?? 80) || 0),
    );
    const color = String(HTMLAttributes.color || "");

    return [
      "div",
      mergeAttributes({
        "data-type": "skill-bar",
        "data-label": label,
        "data-level": String(level),
        "data-color": color,
        class: "cv-skill-bar",
        ...(color ? { style: `--cv-skill-color:${color}` } : {}),
      }),
      ["span", { class: "cv-skill-bar-label" }, label],
      [
        "div",
        { class: "cv-skill-bar-track" },
        ["div", { class: "cv-skill-bar-fill", style: `width:${level}%` }],
      ],
      ["span", { class: "cv-skill-bar-value" }, `${level}%`],
    ];
  },
});
