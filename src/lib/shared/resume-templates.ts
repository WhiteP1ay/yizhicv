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
  fontSize: number;
  lineHeight: number;
  sectionGap: number;
  pagePadding: number;
  customCss: string;
  layout: ResumeLayout;
  sections: ResumeSection[];
}

function blurSpan(text: string) {
  return `<span data-blur="true" class="cv-blur-mark">${text}</span>`;
}

function sideRow(leftHtml: string, rightHtml: string, leftPct = 74) {
  return `<table data-layout="side" data-left="${leftPct}" class="cv-side-layout" style="--cv-side-left: ${leftPct};"><tbody><tr><td style="vertical-align: middle;">${leftHtml}</td><td style="vertical-align: middle;">${rightHtml}</td></tr></tbody></table>`;
}

function headerWithPhoto(options: {
  name: string;
  roleLine: string;
  contactLine: string;
  avatarSrc: string;
  photoWidth?: number;
}) {
  const { name, roleLine, contactLine, avatarSrc, photoWidth = 76 } = options;
  return sideRow(
    `<h1>${blurSpan(name)}</h1><p><strong>${roleLine}</strong></p><p>${contactLine}</p>`,
    `<img src="${avatarSrc}" alt="个人证件照" width="${photoWidth}" data-alignment="right" data-display="block" data-blur="true" class="cv-image-block" />`,
    78,
  );
}

function sidebarProfileWithPhoto(options: {
  name: string;
  role: string;
  metaLines: string[];
  avatarSrc: string;
  photoWidth?: number;
}) {
  const { name, role, metaLines, avatarSrc, photoWidth = 88 } = options;
  return [
    `<img src="${avatarSrc}" alt="个人证件照" width="${photoWidth}" data-alignment="center" data-display="block" data-blur="true" class="cv-image-block" />`,
    `<h1 style="text-align: center;">${blurSpan(name)}</h1>`,
    `<p style="text-align: center;"><strong>${role}</strong></p>`,
    `<p>${metaLines.join("<br/>")}</p>`,
  ].join("");
}

const SUMMARY_RICH_HTML = `
<h2>个人优势</h2>
<ol>
  <li>熟练掌握 TypeScript + React / Vue3 技术栈，具备跨框架架构设计与复杂业务抽象能力。</li>
  <li>擅长 Vite / Webpack 构建与运行时调优，主导过多端（PC / H5 / 小程序）复杂系统性能治理。</li>
  <li>具备全栈开发能力，熟悉 Next.js App Router、Node.js 与 PostgreSQL / Drizzle ORM，可独立完成 0 到 1 交付。</li>
  <li>深度实践 AI 工程化落地，熟悉流式对话、Tool Calling、RAG 检索与 Token 精细化计费。</li>
</ol>
`.trim();

const PROJECTS_RICH_HTML = `
<h2>项目经历</h2>
${sideRow(
  "<p><strong>云析智研平台 · C 端资讯与 AI 检索工作台</strong></p>",
  '<p style="text-align: right;">2023.06 - 至今</p>',
  74,
)}
<p>面向行业研究的综合性 C 端平台，覆盖行业资讯、专题研报及 AI 问答分析，支持 PC、H5 与小程序多端形态。</p>
<ol>
  <li>主导核心站点向 Next.js SSR 同构架构平滑迁移，结合流式渲染与增量静态缓存，核心详情页 FCP 缩短 60%。</li>
  <li>针对 AI 问答与研报阅读重型模块，通过路由级分包、编辑器异步加载与 Tree-shaking，首屏关键资源控制在 1.1MB 以内。</li>
  <li>重构数据层引入预加载与乐观更新消除切换延迟；搭建全链路性能埋点与错误告警，线上排障缩短至分钟级。</li>
  <li>基于 pnpm + Turborepo 搭建 Monorepo 组件库与设计 Token 体系，多端 UI 复用率提升至 75%。</li>
</ol>
${sideRow(
  "<p><strong>企业级数字资产与低代码资源管理平台</strong></p>",
  '<p style="text-align: right;">2021.11 - 2023.05</p>',
  74,
)}
<p>基于 Vue3 + Pinia + Element Plus 构建的企业数字资产中心，提供海量素材存储、版本回溯及细粒度权限管控。</p>
<ol>
  <li>基于微前端实现主子应用解耦，支持 6 条业务线独立编译部署与灰度发布。</li>
  <li>封装基于 Web Worker 多线程计算 MD5 的上传 SDK，实现分片上传、断点续传与秒传，上传成功率达 99.6%。</li>
  <li>引入虚拟滚动与图片按需解码，解决上万条物料同屏预览卡顿问题，长列表滚动稳定 60FPS。</li>
</ol>
`.trim();

const EXPERIENCE_RICH_HTML = `
<h2>工作经历</h2>
${sideRow(
  "<p><strong>星图智联信息技术有限公司 · 高级前端架构师</strong></p>",
  '<p style="text-align: right;">2021.07 - 2026.03</p>',
  72,
)}
<ol>
  <li>负责核心前端组技术方案评审与迭代管理，制定 TypeScript 规范与性能基线标准，保障多业务线高质量交付。</li>
  <li>主导 C 端主站、AI 副驾应用及业务中台架构升级与持续调优，显著改善首屏体验与交互流畅度。</li>
  <li>推动设计 Token 自动化同步与 CI/CD 质量门禁落地，搭建内部工程化脚手架，整体研发交付效率提升 35%。</li>
</ol>
${sideRow(
  "<p><strong>云帆数科技术有限公司 · 前端开发工程师</strong></p>",
  '<p style="text-align: right;">2019.07 - 2021.06</p>',
  72,
)}
<p>负责企业级 ITSM 运维管理平台核心模块研发，涵盖值班排班日历、SLA 实时监控告警及可视化流程引擎。</p>
`.trim();

const EDUCATION_WIDE_HTML = `
<h2>教育背景</h2>
${sideRow(
  "<p><strong>华东科技大学 · 软件工程</strong>　全日制本科　GPA 3.74 / 4.0（专业前 8%）</p>",
  '<p style="text-align: right;">2015.09 - 2019.06</p>',
  74,
)}
`.trim();

const EDUCATION_SIDEBAR_HTML = `
<h2>教育背景</h2>
<p><strong>华东科技大学</strong><br/>软件工程 · 全日制本科<br/>2015.09 - 2019.06</p>
<p>GPA 3.74 / 4.0（前 8%）<br/>连续三年一等奖学金</p>
`.trim();

const SKILLS_WIDE_HTML = `
<h2>专业技能</h2>
${sideRow(
  '<div data-type="skill-bar" data-label="TypeScript / React" data-level="94" data-color="" class="cv-skill-bar"><span class="cv-skill-bar-label">TypeScript / React</span><div class="cv-skill-bar-track"><div class="cv-skill-bar-fill" style="width:94%"></div></div><span class="cv-skill-bar-value">94%</span></div><div data-type="skill-bar" data-label="Next.js / Node.js" data-level="88" data-color="" class="cv-skill-bar"><span class="cv-skill-bar-label">Next.js / Node.js</span><div class="cv-skill-bar-track"><div class="cv-skill-bar-fill" style="width:88%"></div></div><span class="cv-skill-bar-value">88%</span></div>',
  '<div data-type="skill-bar" data-label="Vue3 / 工程化调优" data-level="90" data-color="" class="cv-skill-bar"><span class="cv-skill-bar-label">Vue3 / 工程化调优</span><div class="cv-skill-bar-track"><div class="cv-skill-bar-fill" style="width:90%"></div></div><span class="cv-skill-bar-value">90%</span></div><div data-type="skill-bar" data-label="AI 应用 / RAG / MCP" data-level="84" data-color="" class="cv-skill-bar"><span class="cv-skill-bar-label">AI 应用 / RAG / MCP</span><div class="cv-skill-bar-track"><div class="cv-skill-bar-fill" style="width:84%"></div></div><span class="cv-skill-bar-value">84%</span></div>',
  50,
)}
`.trim();

const SKILLS_SIDEBAR_HTML = `
<h2>核心技能</h2>
<div data-type="skill-bar" data-label="React / TS" data-level="94" data-color="" class="cv-skill-bar"><span class="cv-skill-bar-label">React / TS</span><div class="cv-skill-bar-track"><div class="cv-skill-bar-fill" style="width:94%"></div></div><span class="cv-skill-bar-value">94%</span></div>
<div data-type="skill-bar" data-label="Vue3 / Vite" data-level="90" data-color="" class="cv-skill-bar"><span class="cv-skill-bar-label">Vue3 / Vite</span><div class="cv-skill-bar-track"><div class="cv-skill-bar-fill" style="width:90%"></div></div><span class="cv-skill-bar-value">90%</span></div>
<div data-type="skill-bar" data-label="Next.js" data-level="88" data-color="" class="cv-skill-bar"><span class="cv-skill-bar-label">Next.js</span><div class="cv-skill-bar-track"><div class="cv-skill-bar-fill" style="width:88%"></div></div><span class="cv-skill-bar-value">88%</span></div>
<div data-type="skill-bar" data-label="AI / RAG" data-level="84" data-color="" class="cv-skill-bar"><span class="cv-skill-bar-label">AI / RAG</span><div class="cv-skill-bar-track"><div class="cv-skill-bar-fill" style="width:84%"></div></div><span class="cv-skill-bar-value">84%</span></div>
`.trim();

const HONORS_SIDEBAR_HTML = `
<h2>荣誉与语言</h2>
<ul>
  <li>大学英语六级（CET-6 586），流畅阅读英文技术文档</li>
  <li>2024 年度公司最佳架构落地奖</li>
  <li>开源简历引擎作者（1.5k+ Star）</li>
</ul>
`.trim();

const CLASSIC_SPLIT_CSS = `
/* 极简黑白双栏皮肤 */
aside.cv-slot-sidebar {
  background: #f8fafc;
  margin-top: calc(var(--cv-page-padding, 12mm) * -1);
  margin-bottom: calc(var(--cv-page-padding, 12mm) * -1);
  margin-left: calc(var(--cv-page-padding, 12mm) * -1);
  padding: var(--cv-page-padding, 12mm) 14px var(--cv-page-padding, 12mm) var(--cv-page-padding, 12mm);
}
img {
  border-radius: 10px;
  border: 2px solid #ffffff;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.12);
}
.cv-image-frame.is-block,
img.cv-image-block {
  margin-top: 0 !important;
  margin-bottom: 0.45rem !important;
}
table.cv-side-layout {
  margin: 0.2em 0 0.15em !important;
}
table.cv-side-layout td:last-child p {
  color: #64748b;
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
}
ol li::marker,
ul li::marker {
  color: var(--cv-theme, #0f172a);
  font-weight: 600;
}
`.trim();

const BLUE_CARD_CSS = `
/* 商务蓝浅卡皮肤 */
.cv-section-surface[data-surface="tint"] {
  background: linear-gradient(135deg, color-mix(in srgb, var(--cv-theme, #1d4ed8) 8%, #ffffff) 0%, color-mix(in srgb, var(--cv-theme, #1d4ed8) 3%, #ffffff) 100%);
  border: 1px solid color-mix(in srgb, var(--cv-theme, #1d4ed8) 14%, transparent);
  border-left: 4px solid var(--cv-theme, #1d4ed8);
  padding: 14px 18px;
  border-radius: 8px;
}
.cv-section-surface[data-surface="tint"] h1 {
  color: var(--cv-theme, #1d4ed8);
  margin-top: 0 !important;
}
.cv-section-surface[data-surface="tint"] img {
  border-radius: 8px;
  border: 2.5px solid #ffffff;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.14);
}
.cv-section-surface[data-surface="tint"] .cv-image-frame.is-block,
.cv-section-surface[data-surface="tint"] img.cv-image-block {
  margin: 0 0 0 auto !important;
}
table.cv-side-layout {
  margin: 0.2em 0 0.15em !important;
}
table.cv-side-layout td:first-child {
  padding-right: 10px;
}
table.cv-side-layout td:last-child p {
  color: #64748b;
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
}
ol li::marker,
ul li::marker {
  color: var(--cv-theme, #1d4ed8);
  font-weight: 600;
}
`.trim();

const NAVY_BANNER_CSS = `
/* 深蓝通栏线条皮肤 */
.cv-section-surface[data-surface="solid"] {
  background: linear-gradient(135deg, var(--cv-theme, #1e3a8a) 0%, color-mix(in srgb, var(--cv-theme, #1e3a8a) 68%, #020617) 100%);
  box-shadow: inset 0 -3px 0 color-mix(in srgb, var(--cv-theme, #1e3a8a) 40%, #ffffff);
}
.cv-section-surface[data-surface="solid"] h1 {
  font-size: 1.9em !important;
  letter-spacing: 0.02em;
  margin-top: 0 !important;
}
.cv-section-surface[data-surface="solid"] img {
  border-radius: 8px;
  border: 2.5px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 6px 18px rgba(2, 6, 23, 0.35);
}
.cv-section-surface[data-surface="solid"] .cv-image-frame.is-block,
.cv-section-surface[data-surface="solid"] img.cv-image-block {
  margin: 0 0 0 auto !important;
}
table.cv-side-layout {
  margin: 0.2em 0 0.15em !important;
}
table.cv-side-layout td:first-child {
  padding-right: 10px;
}
table.cv-side-layout td:last-child p {
  color: #64748b;
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
}
ol li::marker,
ul li::marker {
  color: var(--cv-theme, #1e3a8a);
  font-weight: 600;
}
`.trim();

const EMERALD_SPLIT_CSS = `
/* 湖青商务双栏皮肤 */
.cv-section-surface[data-surface="solid"] {
  background: linear-gradient(160deg, var(--cv-theme, #0f766e) 0%, color-mix(in srgb, var(--cv-theme, #0f766e) 70%, #042f2e) 100%);
  border-radius: 10px;
  padding: 16px 14px;
}
.cv-section-surface[data-surface="solid"] img {
  aspect-ratio: 1 / 1;
  object-fit: cover;
  object-position: top center;
  border-radius: 9999px;
  border: 3px solid rgba(255, 255, 255, 0.88);
  box-shadow: 0 6px 16px rgba(4, 47, 46, 0.3);
}
.cv-section-surface[data-surface="solid"] .cv-image-frame.is-block,
.cv-section-surface[data-surface="solid"] img.cv-image-block {
  margin-top: 0 !important;
  margin-bottom: 0.5rem !important;
}
.cv-section-surface[data-surface="solid"] h1 {
  font-size: 1.55em !important;
  margin-bottom: 0.15em !important;
}
table.cv-side-layout {
  margin: 0.2em 0 0.15em !important;
}
table.cv-side-layout td:last-child p {
  color: #64748b;
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
}
ol li::marker,
ul li::marker {
  color: var(--cv-theme, #0f766e);
  font-weight: 600;
}
`.trim();

export const RESUME_TEMPLATES: ResumeTemplate[] = [
  {
    id: "classic-split",
    name: "极简黑白双栏",
    description: "灰底侧栏 + 职业证件照 + 完整项目与工程亮点，经典耐看",
    themeColor: "#0f172a",
    headingStyle: "underline",
    fontSize: 9.5,
    lineHeight: 1.48,
    sectionGap: 12,
    pagePadding: 11,
    customCss: CLASSIC_SPLIT_CSS,
    layout: {
      sidebarWidth: 215,
      dividerWidth: 1,
      dividerColor: "#e2e8f0",
      dividerStyle: "solid",
      dividerLength: "full",
    },
    sections: [
      {
        id: "sec_profile",
        slot: "sidebar",
        visible: true,
        content: sidebarProfileWithPhoto({
          name: "林知行",
          role: "资深前端 / 全栈工程师",
          metaLines: [
            "男 · 7 年经验 · 北京",
            blurSpan("138 0000 8143"),
            blurSpan("linzhixing@example.com"),
            blurSpan("whitemeta.example.cn"),
          ],
          avatarSrc: "/images/avatars/avatar-classic.svg",
          photoWidth: 88,
        }),
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_skills",
        slot: "sidebar",
        visible: true,
        content: SKILLS_SIDEBAR_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_education",
        slot: "sidebar",
        visible: true,
        content: EDUCATION_SIDEBAR_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_honors",
        slot: "sidebar",
        visible: true,
        content: HONORS_SIDEBAR_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_summary",
        slot: "main",
        visible: true,
        content: SUMMARY_RICH_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_projects",
        slot: "main",
        visible: true,
        content: PROJECTS_RICH_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_experience",
        slot: "main",
        visible: true,
        content: EXPERIENCE_RICH_HTML,
        surface: "none",
        fullBleed: false,
      },
    ],
  },
  {
    id: "blue-card",
    name: "商务蓝浅卡",
    description: "浅蓝渐变信息卡 + 右侧证件照 + 蓝字底线标题，清爽干练",
    themeColor: "#1d4ed8",
    headingStyle: "underline",
    fontSize: 9.5,
    lineHeight: 1.46,
    sectionGap: 11,
    pagePadding: 11,
    customCss: BLUE_CARD_CSS,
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
        content: headerWithPhoto({
          name: "陈景行",
          roleLine: "高级全栈工程师 · 7 年工作经验 · 期望城市：北京 / 上海",
          contactLine: `男 · 本科 · ${blurSpan("138 0000 8143")} · ${blurSpan("chenjingxing@example.com")} · ${blurSpan("github.com/chenjx")}`,
          avatarSrc: "/images/avatars/avatar-blue.svg",
          photoWidth: 74,
        }),
        surface: "tint",
        fullBleed: false,
      },
      {
        id: "sec_summary",
        slot: "main",
        visible: true,
        content: SUMMARY_RICH_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_projects",
        slot: "main",
        visible: true,
        content: PROJECTS_RICH_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_experience",
        slot: "main",
        visible: true,
        content: EXPERIENCE_RICH_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_education",
        slot: "main",
        visible: true,
        content: EDUCATION_WIDE_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_skills",
        slot: "main",
        visible: true,
        content: SKILLS_WIDE_HTML,
        surface: "none",
        fullBleed: false,
      },
    ],
  },
  {
    id: "navy-banner",
    name: "深蓝通栏线条",
    description: "满幅深蓝渐变顶栏 + 白边证件照 + 胶囊延伸线标题",
    themeColor: "#1e3a8a",
    headingStyle: "pill-line",
    fontSize: 9.5,
    lineHeight: 1.46,
    sectionGap: 11,
    pagePadding: 11,
    customCss: NAVY_BANNER_CSS,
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
        content: headerWithPhoto({
          name: "苏晚晴",
          roleLine: "资深前端架构师 · 7 年经验 · 期望城市：北京 · 全日制本科",
          contactLine: `${blurSpan("139 0000 6218")} · ${blurSpan("suwanqing@example.com")} · 个人主页：${blurSpan("suwanqing.example.cn")}`,
          avatarSrc: "/images/avatars/avatar-navy.svg",
          photoWidth: 74,
        }),
        surface: "solid",
        fullBleed: true,
      },
      {
        id: "sec_summary",
        slot: "main",
        visible: true,
        content: SUMMARY_RICH_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_projects",
        slot: "main",
        visible: true,
        content: PROJECTS_RICH_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_experience",
        slot: "main",
        visible: true,
        content: EXPERIENCE_RICH_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_education",
        slot: "main",
        visible: true,
        content: EDUCATION_WIDE_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_skills",
        slot: "main",
        visible: true,
        content: SKILLS_WIDE_HTML,
        surface: "none",
        fullBleed: false,
      },
    ],
  },
  {
    id: "emerald-split",
    name: "湖青商务双栏",
    description: "深湖青圆形头像名片 + 贯通整页中线 + 左色条标题",
    themeColor: "#0f766e",
    headingStyle: "left-bar",
    fontSize: 9.5,
    lineHeight: 1.48,
    sectionGap: 12,
    pagePadding: 11,
    customCss: EMERALD_SPLIT_CSS,
    layout: {
      sidebarWidth: 215,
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
        content: sidebarProfileWithPhoto({
          name: "许清禾",
          role: "前端架构 / AI 应用工程师",
          metaLines: [
            "7 年经验 · 上海 / 北京",
            blurSpan("136 0000 9402"),
            blurSpan("xuqinghe@example.com"),
            blurSpan("github.com/xuqinghe"),
          ],
          avatarSrc: "/images/avatars/avatar-emerald.svg",
          photoWidth: 82,
        }),
        surface: "solid",
        fullBleed: false,
      },
      {
        id: "sec_skills",
        slot: "sidebar",
        visible: true,
        content: SKILLS_SIDEBAR_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_education",
        slot: "sidebar",
        visible: true,
        content: EDUCATION_SIDEBAR_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_honors",
        slot: "sidebar",
        visible: true,
        content: HONORS_SIDEBAR_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_summary",
        slot: "main",
        visible: true,
        content: SUMMARY_RICH_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_projects",
        slot: "main",
        visible: true,
        content: PROJECTS_RICH_HTML,
        surface: "none",
        fullBleed: false,
      },
      {
        id: "sec_experience",
        slot: "main",
        visible: true,
        content: EXPERIENCE_RICH_HTML,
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
    settings: {
      isBlurMode: false,
    },
    design: {
      ...defaultResume.design,
      themeColor: template.themeColor,
      headingStyle: template.headingStyle,
      fontSize: template.fontSize,
      lineHeight: template.lineHeight,
      sectionGap: template.sectionGap,
      pagePadding: template.pagePadding,
      customCss: template.customCss,
    },
    pages: [
      {
        id: "page_1",
        layout: { ...template.layout },
        sections: template.sections.map((section) => ({ ...section })),
      },
    ],
  };
}
