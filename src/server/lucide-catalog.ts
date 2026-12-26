import "server-only";

import fs from "node:fs";
import path from "node:path";
import type { SvgElementSpec } from "@/lib/shared/resume-icons";

export type IconCategoryId =
  | "featured"
  | "all"
  | "contact"
  | "work"
  | "tech"
  | "education"
  | "design"
  | "arrows"
  | "symbols";

export interface CatalogIcon {
  name: string;
  elements: SvgElementSpec[];
  categories: IconCategoryId[];
  keywords: string;
}

export const ICON_CATEGORIES: Array<{ id: IconCategoryId; label: string }> = [
  { id: "featured", label: "简历常用" },
  { id: "all", label: "全部" },
  { id: "contact", label: "联系社交" },
  { id: "work", label: "商务职场" },
  { id: "tech", label: "开发科技" },
  { id: "education", label: "教育文档" },
  { id: "design", label: "设计媒体" },
  { id: "arrows", label: "箭头指引" },
  { id: "symbols", label: "符号状态" },
];

const FEATURED_NAMES = [
  "phone",
  "smartphone",
  "mail",
  "map-pin",
  "globe",
  "github",
  "linkedin",
  "link",
  "user",
  "user-round",
  "calendar",
  "cake",
  "briefcase",
  "building-2",
  "graduation-cap",
  "book-open",
  "folder-kanban",
  "folder-git-2",
  "code-2",
  "terminal",
  "cpu",
  "database",
  "layers",
  "wrench",
  "award",
  "trophy",
  "medal",
  "sparkles",
  "star",
  "target",
  "rocket",
  "zap",
  "flame",
  "languages",
  "palette",
  "file-text",
  "check-circle-2",
  "badge-check",
  "shield-check",
  "heart",
  "compass",
  "lightbulb",
  "trending-up",
  "bar-chart-3",
  "users",
  "message-square",
  "send",
  "bookmark",
];

const FEATURED_SET = new Set(FEATURED_NAMES);

/** 常用中文检索关键词映射，方便直接搜中文 */
const ZH_KEYWORDS: Array<[RegExp, string]> = [
  [/phone|call|smartphone/, "电话 手机 联系"],
  [/mail|inbox|send|at-sign/, "邮箱 邮件 联系"],
  [/map|pin|navigation|compass|locate/, "地址 城市 位置 定位"],
  [/globe|earth|link|external/, "网站 主页 博客 链接"],
  [/github|git/, "开源 代码 仓库"],
  [/user|person|contact|smile/, "个人 头像 用户 自我评价"],
  [/briefcase|building|landmark|store|handshake/, "工作 经历 公司 职场 商务"],
  [/graduation|school|university|book|library/, "教育 学历 毕业 学校 课程"],
  [/folder|kanban|clipboard|list|file|scroll/, "项目 经历 文档 简历 作品"],
  [
    /code|terminal|cpu|server|database|cloud|bug|bot|brain/,
    "技术 开发 编程 架构 AI 算法",
  ],
  [/wrench|hammer|settings|sliders|cog|tool/, "技能 工具 工程"],
  [/award|trophy|medal|crown|gem|ribbon/, "荣誉 奖项 证书 奖学金"],
  [/language|translate/, "语言 英语 翻译"],
  [/star|sparkle|rocket|flame|zap|lightbulb/, "优势 亮点 推荐 评分 创新"],
  [/target|flag|goal|trending|chart/, "意向 目标 增长 数据 指标"],
  [/calendar|clock|timer|history|hourglass/, "时间 日期 年限 经验"],
  [
    /palette|brush|pen|image|camera|video|music|layout|grid/,
    "设计 视觉 媒体 作品集",
  ],
  [/check|shield|badge|lock|verified/, "认证 校验 安全 通过"],
  [/arrow|chevron|move|corner|download|upload|refresh/, "箭头 方向 导出 上传"],
  [/heart|thumbs|message|chat|share|bell/, "社交 评价 沟通 兴趣 爱好"],
];

const ALLOWED_SVG_TAGS = new Set<SvgElementSpec[0]>([
  "path",
  "circle",
  "rect",
  "line",
  "polygon",
  "polyline",
  "ellipse",
]);

function classifyIcon(name: string): IconCategoryId[] {
  const cats: IconCategoryId[] = ["all"];
  if (FEATURED_SET.has(name)) cats.push("featured");

  if (
    /phone|mail|message|chat|send|share|link|globe|map|pin|at-sign|bell|rss|github|linkedin|twitter|facebook|instagram|youtube|radio|wifi|contact|inbox|megaphone/.test(
      name,
    )
  ) {
    cats.push("contact");
  }
  if (
    /briefcase|building|landmark|award|trophy|medal|target|trending|chart|dollar|wallet|credit|bank|badge|calendar|clock|timer|user|users|handshake|presentation|pie|bar-|receipt|coins|gem|crown/.test(
      name,
    )
  ) {
    cats.push("work");
  }
  if (
    /code|terminal|cpu|database|server|cloud|git|bug|bot|brain|wrench|settings|sliders|cog|layers|box|package|shield|lock|key|binary|braces|brackets|webhook|circuit|hard-drive|laptop|monitor|smartphone|tablet|network|workflow|sparkle|zap/.test(
      name,
    )
  ) {
    cats.push("tech");
  }
  if (
    /graduation|school|book|library|file|folder|clipboard|notebook|notepad|pen|pencil|edit|bookmark|paperclip|scroll|newspaper|sticky|text|type|heading|align|list|table|sheet|language|quote/.test(
      name,
    )
  ) {
    cats.push("education");
  }
  if (
    /palette|brush|paint|image|camera|video|film|music|audio|mic|volume|play|pause|layout|grid|columns|rows|crop|eye|sun|moon|compass|figma|framer|shapes|swatch|wand|aperture|contrast|droplet/.test(
      name,
    )
  ) {
    cats.push("design");
  }
  if (
    /arrow|chevron|corner|move|refresh|rotate|undo|redo|external|download|upload|repeat|shuffle|maximize|minimize|expand|shrink|log-in|log-out|step-/.test(
      name,
    )
  ) {
    cats.push("arrows");
  }
  if (
    /check|star|heart|flame|circle|square|triangle|hexagon|octagon|diamond|plus|minus|x$|info|alert|help|hash|tag|flag|thumbs|smile|frown|meh|lightbulb|rocket|anchor|pin|dot|asterisk|percent/.test(
      name,
    )
  ) {
    cats.push("symbols");
  }
  return cats;
}

function buildKeywords(name: string): string {
  const extra: string[] = [name, name.replace(/-/g, " ")];
  for (const [pattern, zh] of ZH_KEYWORDS) {
    if (pattern.test(name)) extra.push(zh);
  }
  return extra.join(" ").toLowerCase();
}

let cachedCatalog: CatalogIcon[] | null = null;

function loadCatalog(): CatalogIcon[] {
  if (cachedCatalog) return cachedCatalog;

  const dir = path.join(
    process.cwd(),
    "node_modules/lucide-react/dist/esm/icons",
  );
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".mjs"));
  const items: CatalogIcon[] = [];
  const seen = new Set<string>();

  for (const file of files) {
    const content = fs.readFileSync(path.join(dir, file), "utf8");
    const nameMatch = content.match(/name:\s*"([^"]+)"/);
    const nodeMatch = content.match(/node:\s*(\[\s*\[[\s\S]*?\]\s*\])/);
    if (!nameMatch || !nodeMatch) continue;
    const name = nameMatch[1];
    if (seen.has(name)) continue;

    try {
      const jsonText = nodeMatch[1].replace(
        /([{,\s])([a-zA-Z_][a-zA-Z0-9_-]*)\s*:/g,
        '$1"$2":',
      );
      const rawNodes = JSON.parse(jsonText) as Array<
        [string, Record<string, unknown>]
      >;
      const elements: SvgElementSpec[] = [];
      for (const [tag, attrs] of rawNodes) {
        if (!ALLOWED_SVG_TAGS.has(tag as SvgElementSpec[0])) continue;
        const clean: Record<string, string> = {};
        for (const [k, v] of Object.entries(attrs)) {
          if (k === "key") continue;
          clean[k] = String(v);
        }
        elements.push([tag as SvgElementSpec[0], clean]);
      }
      if (elements.length === 0) continue;

      seen.add(name);
      items.push({
        name,
        elements,
        categories: classifyIcon(name),
        keywords: buildKeywords(name),
      });
    } catch {
      // 跳过异常文件
    }
  }

  // 简历常用图标按精选顺序置前，其余按字母序排列
  const featuredRank = new Map(FEATURED_NAMES.map((n, i) => [n, i]));
  items.sort((a, b) => {
    const ra = featuredRank.get(a.name);
    const rb = featuredRank.get(b.name);
    if (ra != null && rb != null) return ra - rb;
    if (ra != null) return -1;
    if (rb != null) return 1;
    return a.name.localeCompare(b.name);
  });

  cachedCatalog = items;
  return items;
}

export function queryLucideCatalog(options: {
  category?: string;
  query?: string;
  offset?: number;
  limit?: number;
}) {
  const catalog = loadCatalog();
  const q = (options.query ?? "").trim().toLowerCase();
  const category = (options.category || "featured") as IconCategoryId;
  const offset = Math.max(0, options.offset ?? 0);
  const limit = Math.max(1, Math.min(200, options.limit ?? 120));

  // 有搜索词且在 featured 分类时，默认跨全量 2000+ 图标搜索，避免搜不到冷门图标
  const effectiveCategory: IconCategoryId =
    q && category === "featured" ? "all" : category;

  const filtered = catalog.filter((item) => {
    if (
      effectiveCategory !== "all" &&
      !item.categories.includes(effectiveCategory)
    ) {
      return false;
    }
    if (!q) return true;
    return item.keywords.includes(q);
  });

  const slice = filtered.slice(offset, offset + limit).map((item) => ({
    name: item.name,
    elements: item.elements,
  }));

  return {
    items: slice,
    total: filtered.length,
    catalogTotal: catalog.length,
    hasMore: offset + slice.length < filtered.length,
    categories: ICON_CATEGORIES,
  };
}
