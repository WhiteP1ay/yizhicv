export type SvgElementSpec = [
  "path" | "circle" | "rect" | "line" | "polygon" | "polyline" | "ellipse",
  Record<string, string>,
];

export interface ResumeIconDef {
  name: string;
  label: string;
  category: "contact" | "section" | "general";
  /** 标准 24x24 Lucide 线条矢量元素数组（供 React NodeView 与 ProseMirror renderHTML 共用） */
  elements: SvgElementSpec[];
}

export const RESUME_ICONS: ResumeIconDef[] = [
  // 联系与个人信息
  {
    name: "phone",
    label: "电话",
    category: "contact",
    elements: [
      [
        "path",
        {
          d: "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z",
        },
      ],
    ],
  },
  {
    name: "mail",
    label: "邮箱",
    category: "contact",
    elements: [
      ["rect", { width: "20", height: "16", x: "2", y: "4", rx: "2" }],
      ["path", { d: "m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" }],
    ],
  },
  {
    name: "map-pin",
    label: "城市",
    category: "contact",
    elements: [
      [
        "path",
        {
          d: "M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0",
        },
      ],
      ["circle", { cx: "12", cy: "10", r: "3" }],
    ],
  },
  {
    name: "globe",
    label: "主页",
    category: "contact",
    elements: [
      ["circle", { cx: "12", cy: "12", r: "10" }],
      ["path", { d: "M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" }],
      ["path", { d: "M2 12h20" }],
    ],
  },
  {
    name: "github",
    label: "GitHub",
    category: "contact",
    elements: [
      [
        "path",
        {
          d: "M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4",
        },
      ],
      ["path", { d: "M9 18c-4.51 2-5-2-7-2" }],
    ],
  },
  {
    name: "link",
    label: "链接",
    category: "contact",
    elements: [
      [
        "path",
        {
          d: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71",
        },
      ],
      [
        "path",
        {
          d: "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
        },
      ],
    ],
  },
  {
    name: "user",
    label: "个人",
    category: "contact",
    elements: [
      ["path", { d: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" }],
      ["circle", { cx: "12", cy: "7", r: "4" }],
    ],
  },
  {
    name: "calendar",
    label: "日期",
    category: "contact",
    elements: [
      ["path", { d: "M8 2v4" }],
      ["path", { d: "M16 2v4" }],
      ["rect", { width: "18", height: "18", x: "3", y: "4", rx: "2" }],
      ["path", { d: "M3 10h18" }],
    ],
  },

  // 模块标题常用
  {
    name: "briefcase",
    label: "工作",
    category: "section",
    elements: [
      ["path", { d: "M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" }],
      ["rect", { width: "20", height: "14", x: "2", y: "6", rx: "2" }],
    ],
  },
  {
    name: "graduation-cap",
    label: "教育",
    category: "section",
    elements: [
      [
        "path",
        {
          d: "M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z",
        },
      ],
      ["path", { d: "M22 10v6" }],
      ["path", { d: "M6 12.5V16a6 3 0 0 0 12 0v-3.5" }],
    ],
  },
  {
    name: "folder-kanban",
    label: "项目",
    category: "section",
    elements: [
      [
        "path",
        {
          d: "M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z",
        },
      ],
      ["path", { d: "M8 10v4" }],
      ["path", { d: "M12 10v2" }],
      ["path", { d: "M16 10v6" }],
    ],
  },
  {
    name: "code-2",
    label: "技术",
    category: "section",
    elements: [
      ["path", { d: "m18 16 4-4-4-4" }],
      ["path", { d: "m6 8-4 4 4 4" }],
      ["path", { d: "m14.5 4-5 16" }],
    ],
  },
  {
    name: "wrench",
    label: "技能",
    category: "section",
    elements: [
      [
        "path",
        {
          d: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",
        },
      ],
    ],
  },
  {
    name: "award",
    label: "荣誉",
    category: "section",
    elements: [
      [
        "path",
        {
          d: "m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526",
        },
      ],
      ["circle", { cx: "12", cy: "8", r: "6" }],
    ],
  },
  {
    name: "trophy",
    label: "奖项",
    category: "section",
    elements: [
      ["path", { d: "M6 9H4.5a2.5 2.5 0 0 1 0-5H6" }],
      ["path", { d: "M18 9h1.5a2.5 2.5 0 0 0 0-5H18" }],
      ["path", { d: "M4 22h16" }],
      [
        "path",
        { d: "M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" },
      ],
      [
        "path",
        { d: "M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" },
      ],
      ["path", { d: "M18 2H6v7a6 6 0 0 0 12 0V2Z" }],
    ],
  },
  {
    name: "sparkles",
    label: "优势",
    category: "section",
    elements: [
      [
        "path",
        {
          d: "M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z",
        },
      ],
    ],
  },
  {
    name: "languages",
    label: "语言",
    category: "section",
    elements: [
      ["path", { d: "m5 8 6 6" }],
      ["path", { d: "m4 14 6-6 2-3" }],
      ["path", { d: "M2 5h12" }],
      ["path", { d: "M7 2h1" }],
      ["path", { d: "m22 22-5-10-5 10" }],
      ["path", { d: "M14 18h6" }],
    ],
  },
  {
    name: "book-open",
    label: "经历",
    category: "section",
    elements: [
      ["path", { d: "M12 7v14" }],
      [
        "path",
        {
          d: "M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z",
        },
      ],
    ],
  },

  // 通用与行业
  {
    name: "star",
    label: "星标",
    category: "general",
    elements: [
      [
        "polygon",
        {
          points:
            "12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2",
        },
      ],
    ],
  },
  {
    name: "target",
    label: "意向",
    category: "general",
    elements: [
      ["circle", { cx: "12", cy: "12", r: "10" }],
      ["circle", { cx: "12", cy: "12", r: "6" }],
      ["circle", { cx: "12", cy: "12", r: "2" }],
    ],
  },
  {
    name: "rocket",
    label: "亮点",
    category: "general",
    elements: [
      [
        "path",
        {
          d: "M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z",
        },
      ],
      [
        "path",
        {
          d: "m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z",
        },
      ],
      ["path", { d: "M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" }],
      ["path", { d: "M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" }],
    ],
  },
  {
    name: "cpu",
    label: "AI/架构",
    category: "general",
    elements: [
      ["rect", { width: "16", height: "16", x: "4", y: "4", rx: "2" }],
      ["rect", { width: "6", height: "6", x: "9", y: "9", rx: "1" }],
      ["path", { d: "M15 2v2" }],
      ["path", { d: "M15 20v2" }],
      ["path", { d: "M2 15h2" }],
      ["path", { d: "M2 9h2" }],
      ["path", { d: "M20 15h2" }],
      ["path", { d: "M20 9h2" }],
      ["path", { d: "M9 2v2" }],
      ["path", { d: "M9 20v2" }],
    ],
  },
  {
    name: "layers",
    label: "体系",
    category: "general",
    elements: [
      [
        "path",
        {
          d: "M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z",
        },
      ],
      [
        "path",
        {
          d: "M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12",
        },
      ],
      [
        "path",
        {
          d: "M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17",
        },
      ],
    ],
  },
  {
    name: "building-2",
    label: "公司",
    category: "general",
    elements: [
      ["path", { d: "M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" }],
      ["path", { d: "M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" }],
      ["path", { d: "M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" }],
      ["path", { d: "M10 6h4" }],
      ["path", { d: "M10 10h4" }],
      ["path", { d: "M10 14h4" }],
      ["path", { d: "M10 18h4" }],
    ],
  },
  {
    name: "check-circle-2",
    label: "认证",
    category: "general",
    elements: [
      ["circle", { cx: "12", cy: "12", r: "10" }],
      ["path", { d: "m9 12 2 2 4-4" }],
    ],
  },
  {
    name: "zap",
    label: "效率",
    category: "general",
    elements: [
      [
        "path",
        {
          d: "M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z",
        },
      ],
    ],
  },
  {
    name: "file-text",
    label: "文档",
    category: "general",
    elements: [
      [
        "path",
        { d: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" },
      ],
      ["path", { d: "M14 2v4a2 2 0 0 0 2 2h4" }],
      ["path", { d: "M10 9H8" }],
      ["path", { d: "M16 13H8" }],
      ["path", { d: "M16 17H8" }],
    ],
  },
];

const ICON_MAP = new Map<string, ResumeIconDef>(
  RESUME_ICONS.map((icon) => [icon.name, icon]),
);

export function getResumeIcon(name: string): ResumeIconDef {
  return ICON_MAP.get(name) ?? RESUME_ICONS[0];
}

const HEADING_ICON_RULES: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /教育|学历|毕业|院校|education/i, name: "graduation-cap" },
  {
    pattern: /工作|职业|实习|履历|employment|work|experience/i,
    name: "briefcase",
  },
  { pattern: /项目|案例|作品|project/i, name: "folder-kanban" },
  { pattern: /技术|编程|架构|开发|tech|stack/i, name: "code-2" },
  { pattern: /技能|工具|专长|能力|skill/i, name: "wrench" },
  { pattern: /奖项|获奖|竞赛|prize|trophy/i, name: "trophy" },
  { pattern: /荣誉|开源|证书|认证|专利|honor|award|cert/i, name: "award" },
  { pattern: /语言|外语|英语|language/i, name: "languages" },
  {
    pattern: /优势|评价|简介|总结|亮点|summary|profile|about/i,
    name: "sparkles",
  },
  { pattern: /意向|目标|期望|target|objective/i, name: "target" },
  { pattern: /校园|社团|活动|出版|研究|book|research/i, name: "book-open" },
];

/** 根据章节标题文字智能匹配内置矢量图标名 */
export function guessSectionIconName(headingText: string): string {
  const clean = headingText.replace(/<[^>]+>/g, "").trim();
  for (const rule of HEADING_ICON_RULES) {
    if (rule.pattern.test(clean)) return rule.name;
  }
  return "sparkles";
}
