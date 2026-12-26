import {
  defaultResume,
  type HeadingStyle,
  type ResumeLayout,
  type ResumeSection,
  type YizhiResume,
} from "@/types/resume";

export type ResumeTemplateId =
  | "classic-split"
  | "blue-card"
  | "navy-banner"
  | "emerald-split";

export interface ResumeTemplate {
  id: ResumeTemplateId;
  name: string;
  description: string;
  themeColor: string;
  headingStyle: HeadingStyle;
  layout: ResumeLayout;
  sections: ResumeSection[];
}

const EXPERIENCE_HTML = `
<h2>工作经历</h2>
<p><strong>高级全栈工程师 · 某知名互联网科技公司</strong>　2023.03 - 至今</p>
<ul>
  <li>主导核心业务系统重构，全面采用 Next.js App Router 与 Tailwind CSS 体系，提升首屏加载性能 45%。</li>
  <li>设计并落地微前端与无头组件库方案，支撑公司 10+ 业务线独立交付。</li>
</ul>
<p><strong>前端工程师 · 某数字科技公司</strong>　2021.07 - 2023.02</p>
<ul>
  <li>负责可视化编辑器与文档导出引擎开发，优化大文档渲染帧率至 60fps。</li>
</ul>
`.trim();

const EDUCATION_HTML = `
<h2>教育背景</h2>
<p><strong>某重点大学 · 计算机科学与技术（本科）</strong>　2018.09 - 2022.06</p>
<p>主修课程：数据结构与算法、操作系统、计算机网络、软件工程 · 获国家励志奖学金</p>
`.trim();

const SKILL_BARS_HTML = `
<h2>专业技能</h2>
<div data-type="skill-bar" data-label="TypeScript / React" data-level="90" data-color="" class="cv-skill-bar"><span class="cv-skill-bar-label">TypeScript / React</span><div class="cv-skill-bar-track"><div class="cv-skill-bar-fill" style="width:90%"></div></div><span class="cv-skill-bar-value">90%</span></div>
<div data-type="skill-bar" data-label="Next.js / Node.js" data-level="85" data-color="" class="cv-skill-bar"><span class="cv-skill-bar-label">Next.js / Node.js</span><div class="cv-skill-bar-track"><div class="cv-skill-bar-fill" style="width:85%"></div></div><span class="cv-skill-bar-value">85%</span></div>
<div data-type="skill-bar" data-label="UI / 产品设计" data-level="75" data-color="" class="cv-skill-bar"><span class="cv-skill-bar-label">UI / 产品设计</span><div class="cv-skill-bar-track"><div class="cv-skill-bar-fill" style="width:75%"></div></div><span class="cv-skill-bar-value">75%</span></div>
`.trim();

const PROFILE_BANNER_HTML = `
<h1>求职者</h1>
<p>求职意向：资深全栈工程师 · 上海 · 1 个月内到岗</p>
<p>138-0000-0000 · me@example.com · github.com/username</p>
`.trim();

export const RESUME_TEMPLATES: ResumeTemplate[] = [
  {
    id: "classic-split",
    name: "极简黑白双栏",
    description: "经典 A4 双栏与极简留白，适合技术与通用岗位",
    themeColor: "#0f172a",
    headingStyle: "plain",
    layout: { ...defaultResume.layout },
    sections: defaultResume.sections.map((section) => ({ ...section })),
  },
  {
    id: "blue-card",
    name: "商务蓝浅卡",
    description: "顶部浅蓝卡片 + 主题色底线标题，清爽耐看",
    themeColor: "#1d4ed8",
    headingStyle: "underline",
    layout: {
      sidebarWidth: 0,
      dividerWidth: 1,
      dividerColor: "#e2e8f0",
      dividerStyle: "solid",
      dividerLength: "content",
    },
    sections: [
      {
        id: "sec_profile",
        slot: "main",
        visible: true,
        content: PROFILE_BANNER_HTML,
        surface: "tint",
        fullBleed: false,
      },
      {
        id: "sec_experience",
        slot: "main",
        visible: true,
        content: EXPERIENCE_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_education",
        slot: "main",
        visible: true,
        content: EDUCATION_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_skills",
        slot: "main",
        visible: true,
        content: SKILL_BARS_HTML,
        surface: "none",
        fullBleed: false,
      },
    ],
  },
  {
    id: "navy-banner",
    name: "深蓝通栏线条",
    description: "满幅深蓝通栏顶栏 + 胶囊延伸线标题 + 技能条",
    themeColor: "#1e3a8a",
    headingStyle: "pill-line",
    layout: {
      sidebarWidth: 0,
      dividerWidth: 1,
      dividerColor: "#e2e8f0",
      dividerStyle: "solid",
      dividerLength: "content",
    },
    sections: [
      {
        id: "sec_profile",
        slot: "main",
        visible: true,
        content: PROFILE_BANNER_HTML,
        surface: "solid",
        fullBleed: true,
      },
      {
        id: "sec_experience",
        slot: "main",
        visible: true,
        content: EXPERIENCE_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_education",
        slot: "main",
        visible: true,
        content: EDUCATION_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_skills",
        slot: "main",
        visible: true,
        content: SKILL_BARS_HTML,
        surface: "none",
        fullBleed: false,
      },
    ],
  },
  {
    id: "emerald-split",
    name: "湖青商务双栏",
    description: "贯通整页中线 + 左色条标题 + 侧栏技能进度条",
    themeColor: "#0f766e",
    headingStyle: "left-bar",
    layout: {
      sidebarWidth: 230,
      dividerWidth: 1,
      dividerColor: "#cbd5e1",
      dividerStyle: "solid",
      dividerLength: "full",
    },
    sections: [
      {
        id: "sec_profile",
        slot: "sidebar",
        visible: true,
        content: `<h1>求职者</h1><p>产品 / 全栈工程师</p><p>138-0000-0000<br/>me@example.com<br/>上海</p>`,
        surface: "tint",
        fullBleed: false,
      },
      {
        id: "sec_skills",
        slot: "sidebar",
        visible: true,
        content: SKILL_BARS_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_experience",
        slot: "main",
        visible: true,
        content: EXPERIENCE_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_education",
        slot: "main",
        visible: true,
        content: EDUCATION_HTML,
        surface: "none",
        fullBleed: false,
      },
    ],
  },
];

export function buildResumeFromTemplate(
  templateId?: ResumeTemplateId,
): YizhiResume {
  const template =
    RESUME_TEMPLATES.find((item) => item.id === templateId) ??
    RESUME_TEMPLATES[0];
  const now = new Date().toISOString();
  return {
    ...defaultResume,
    metadata: {
      id: crypto.randomUUID(),
      title: "未命名",
      createdAt: now,
      updatedAt: now,
      language: "zh",
    },
    layout: { ...template.layout },
    settings: {
      ...defaultResume.settings,
      customColors: [...defaultResume.settings.customColors],
      configCards: { ...defaultResume.settings.configCards },
    },
    sections: template.sections.map((section) => ({ ...section })),
    design: {
      ...defaultResume.design,
      themeColor: template.themeColor,
      headingStyle: template.headingStyle,
    },
  };
}
