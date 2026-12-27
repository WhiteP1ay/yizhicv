# 📝 一纸简历 (YizhiCV)

> 现代极简、高自由度的 AI-Native 一纸简历编辑器与求职副驾。  
> 经典 v1.x 版本完整代码已归档至 [`v1-legacy`](https://github.com/WhiteP1ay/yizhicv/tree/v1-legacy) 分支与 [`v1.0.0`](https://github.com/WhiteP1ay/yizhicv/releases/tag/v1.0.0) Release 标签。

---

## 核心设计与实现思路

本项目旨在解决传统简历工具“格式死板”、“排版溢出难调”以及“空白画布创作焦虑”的核心痛点，基于现代化 Web 与 AI 技术构建：

1. **双轨画布架构 (Artifacts Mode)**
   - **A4 实时画布 + 上下文检查器**：所见即所得实时渲染，基于 Tiptap 富文本内联输入，点击任意元素即可在画布旁调节文字、图片、分割线、技能条、图标与分栏中线样式；
   - **右侧 AI 求职副驾**：内置 DeepSeek 原生能力，支持深度思考、联网搜索、链接阅读与多格式简历/文档上传解析。

2. **极致纯粹的「无类型 Section 积木流」**
   - 取消 `type`、`title`、`showHeader` 等死板表单字段，标题与正文全部内联于 Tiptap 富文本 HTML 中；
   - 支持单页 / 双页（最多 2 张固定 A4 画布），支持模块背景外观（无 / 浅主题底 / 深主题底反白）与通栏贴边；
   - 保留受控净化后的 `customCss`、`StyledBox` 与 `StyledSpan`，既支撑内置模板皮肤，也为后续 AI 原生写入自定义样式提供底座。

3. **按页独立的双槽位自适应布局**
   - 每页均采用 `main` + `sidebar` 双槽位网格，`sidebarWidth === 0` 即为单栏上下流，`sidebarWidth > 0` 即为可拖拽分栏；
   - 纸张规格锁定标准 A4（210mm × 297mm / 794px × 1123px），超页自动提醒并支持顺延至第二页，保证打印与导出所见即所得。

4. **云端同步与账号体系**
   - 使用 GitHub OAuth 登录，简历与 AI 对话云端持久化至 PostgreSQL，并结合按账号隔离的本机离线备份；
   - 内置对象存储图片库（阿里云 OSS 签名直传 + 单账号配额管控）与基于 `pico-CNY` 的高精度 AI 额度账本。

5. **局部敏感内容真脱敏（PDF 导出 & 公开分享）**
   - 支持对任意选中文本与证件照/图片标记脱敏；
   - 公开分享（`/s/[id]`）与脱敏态 PDF 导出均将敏感内容替换为等宽占位字符与匿名占位图，避免底层文本层或图片链接泄露真实隐私；公开分享前还会经内容安全审查。

---

## 核心数据结构（v2.0.0）

工作台偏好（右侧面板宽度、折叠状态、JSON 源码开关、图片备选浮窗坐标、自定义色板等）由 `useWorkspaceStore` 独立保存在浏览器本地；文档实体 `YizhiResume` 仅保存纯粹的简历数据：

```typescript
export interface ResumeSection {
  id: string;
  slot: "main" | "sidebar";
  visible: boolean;
  content: string; // 经白名单净化的 Tiptap HTML
  surface: "none" | "tint" | "solid";
  fullBleed: boolean;
}

export interface ResumeLayout {
  sidebarWidth: number; // 0 = 单栏，>0 = 双栏侧栏宽度
  dividerWidth: number;
  dividerColor: string;
  dividerStyle: "solid" | "dashed";
  dividerLength: "content" | "full";
}

export interface ResumePage {
  id: string;
  layout: ResumeLayout;
  sections: ResumeSection[];
}

export interface ResumeDesign {
  themeColor: string;
  headingStyle: "plain" | "underline" | "left-bar" | "pill-line";
  fontFamily: "sans" | "serif" | "mono";
  fontSize: number;
  lineHeight: number;
  sectionGap: number;
  pagePadding: number;
  customCss: string; // 结构化解析净化后的画布作用域 CSS
}

export interface YizhiResume {
  version: "2.0.0";
  metadata: {
    id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
    language: "zh" | "en";
  };
  settings: {
    isBlurMode: boolean;
  };
  design: ResumeDesign;
  pages: ResumePage[]; // 1-2 页固定 A4
}
```

---

## 技术栈

- **核心框架**：[Next.js 16](https://nextjs.org/) (App Router, Turbopack) + [React 19](https://react.dev/)
- **语言与校验**：[TypeScript](https://www.typescriptlang.org/) + [Zod](https://zod.dev/) + [sanitize-html](https://github.com/apostrophecms/sanitize-html)
- **数据层与存储**：[PostgreSQL](https://www.postgresql.org/) + [Drizzle ORM](https://orm.drizzle.team/) + 阿里云 OSS (`ali-oss`)
- **样式系统**：[Tailwind CSS v4](https://tailwindcss.com/) + [Base UI](https://base-ui.com/) / [shadcn/ui](https://ui.shadcn.com/)
- **状态管理**：[Zustand](https://github.com/pmndrs/zustand) + [zundo](https://github.com/charkour/zundo)（文档撤销/重做与工作台偏好分离）
- **富文本引擎**：[Tiptap v3](https://tiptap.dev/)（自定义左右布局、分割线、技能条、矢量图标、脱敏标记、无损 `StyledBox`/`StyledSpan`）
- **拖拽与代码编辑**：[@dnd-kit](https://dndkit.com/) + [CodeMirror 6](https://codemirror.net/)（按需懒加载）
- **图标与通知**：[Lucide React](https://lucide.dev/)（构建期生成静态图标索引）+ [Simple Icons](https://simpleicons.org/) + [Sonner](https://sonner.emilkowal.ski/)
- **代码质量**：[Biome](https://biomejs.dev/) + [pnpm](https://pnpm.io/)

---

## 快速开始

### 1. 环境要求

- Node.js >= 20.12
- pnpm >= 10
- PostgreSQL 15+

### 2. 环境变量（`.env.local`）

- `DATABASE_URL`：PostgreSQL 连接串
- `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`：GitHub OAuth 应用凭证
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`：Google OAuth 2.0 应用凭证
- `APP_ORIGIN`（生产环境推荐）：站点公网源地址，如 `https://cv.example.com`
- `DEEPSEEK_API_KEY`（可选 `DEEPSEEK_BASE_URL`）：DeepSeek 平台密钥
- `OSS_REGION` / `OSS_BUCKET` / `OSS_ACCESS_KEY_ID` / `OSS_ACCESS_KEY_SECRET` / `OSS_PUBLIC_BASE_URL`：阿里云 OSS 图片库配置

### 3. 本地运行

```bash
# 安装依赖
pnpm install

# 执行数据库迁移
pnpm db:migrate

# 启动开发服务器（自动生成静态图标索引）
pnpm dev

# 代码质量检查与格式化
pnpm lint
pnpm format

# 构建生产产物
pnpm build
```

---

## 开源协议

本项目采用 [MIT](LICENSE) 协议开源。
