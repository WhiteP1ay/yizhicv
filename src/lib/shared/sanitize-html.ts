import sanitizeHtml from "sanitize-html";

const ALLOWED_TAGS = [
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "div",
  "span",
  "br",
  "hr",
  "ul",
  "ol",
  "li",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "code",
  "pre",
  "blockquote",
  "a",
  "img",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "colgroup",
  "col",
  "svg",
  "path",
  "circle",
  "rect",
  "line",
  "polyline",
  "polygon",
  "ellipse",
];

const ALLOWED_ATTRIBUTES: sanitizeHtml.IOptions["allowedAttributes"] = {
  "*": ["class", "style", "data-*"],
  a: ["href", "target", "rel", "title"],
  img: ["src", "alt", "title", "width", "height"],
  hr: ["height", "color"],
  th: ["colspan", "rowspan", "colwidth"],
  td: ["colspan", "rowspan", "colwidth"],
  col: ["span", "width"],
  svg: [
    "xmlns",
    "width",
    "height",
    "viewBox",
    "fill",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "aria-hidden",
  ],
  path: ["d", "fill", "stroke", "stroke-width"],
  circle: ["cx", "cy", "r", "fill", "stroke", "stroke-width"],
  rect: [
    "x",
    "y",
    "width",
    "height",
    "rx",
    "ry",
    "fill",
    "stroke",
    "stroke-width",
  ],
  line: ["x1", "y1", "x2", "y2", "stroke", "stroke-width"],
  polyline: ["points", "fill", "stroke", "stroke-width"],
  polygon: ["points", "fill", "stroke", "stroke-width"],
  ellipse: ["cx", "cy", "rx", "ry", "fill", "stroke", "stroke-width"],
};

const MAX_CUSTOM_CSS_CHARS = 12_000;
const MAX_CUSTOM_CSS_RULES = 200;
const MAX_DATA_IMAGE_CHARS = 65_536;

const CSS_PROP_NAME_RE = /^(?:--[a-zA-Z0-9_-]+|[a-z][a-z0-9-]*)$/;
const FORBIDDEN_CSS_PROPS = new Set(["behavior", "-moz-binding"]);
const DANGEROUS_CSS_VALUE_RE =
  /(?:url|image-set|expression|element|paint)\s*\(|(?:javascript|vbscript|data)\s*:|@import|-moz-binding|behavior\s*:/i;
const SAFE_COLOR_RE =
  /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|(?:rgb|hsl)a?\(\s*[\d.\s%,/]+\)|transparent|currentcolor)$/i;

export function isSafeCssColor(value: string): boolean {
  const trimmed = value.trim();
  return (
    Boolean(trimmed) && trimmed.length <= 64 && SAFE_COLOR_RE.test(trimmed)
  );
}

export function normalizeCssColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  return isSafeCssColor(trimmed) ? trimmed : fallback;
}

/** 词法级剥离 CSS 注释（尊重引号，避免注释拼出新注释或危险关键字） */
function stripCssComments(input: string): string {
  let out = "";
  let i = 0;
  let quote: '"' | "'" | null = null;
  const len = input.length;

  while (i < len) {
    const ch = input[i];
    if (quote) {
      out += ch;
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === "/" && input[i + 1] === "*") {
      const end = input.indexOf("*/", i + 2);
      if (end === -1) break;
      out += " ";
      i = end + 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function hasBalancedParens(value: string): boolean {
  let depth = 0;
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(") depth += 1;
    else if (ch === ")") {
      depth -= 1;
      if (depth < 0) return false;
    }
  }
  return depth === 0 && quote === null;
}

function splitTopLevel(input: string, delimiter: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let depth = 0;
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(" || ch === "[") depth += 1;
    else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    else if (ch === delimiter && depth === 0) {
      parts.push(input.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(input.slice(start));
  return parts;
}

function sanitizeCssDeclaration(rawDecl: string): string | null {
  const colon = rawDecl.indexOf(":");
  if (colon <= 0) return null;

  const prop = rawDecl.slice(0, colon).trim().toLowerCase();
  // 禁止 !important，避免模板或 AI 自定义样式覆盖编辑器交互样式（如对齐、字号、打印规则）
  const value = rawDecl
    .slice(colon + 1)
    .replace(/\s*!\s*important\s*$/i, "")
    .trim();
  if (!prop || !value) return null;
  if (!CSS_PROP_NAME_RE.test(prop) || FORBIDDEN_CSS_PROPS.has(prop)) {
    return null;
  }

  // 禁止反斜杠转义（阻断 \75 rl 绕过）、禁止 HTML 标签起始与花括号
  if (/[\\<{}]|-->/.test(value)) return null;
  if (!hasBalancedParens(value)) return null;
  if (DANGEROUS_CSS_VALUE_RE.test(value)) return null;

  // 禁止 fixed/sticky 脱离 A4 画布覆盖整站 UI
  if (prop === "position" && /\b(?:fixed|sticky)\b/i.test(value)) {
    return null;
  }

  return `${prop}: ${value}`;
}

function sanitizeSelectorSegment(raw: string): string | null {
  const sel = raw.replace(/\s+/g, " ").trim();
  if (!sel || sel.length > 240) return null;
  // 禁止标签起始、花括号、分号、反斜杠、@ 规则、注释关闭与 :has() 父级逃逸
  if (/[\\<{}@;]|-->/.test(sel)) return null;
  if (/:has\s*\(/i.test(sel)) return null;
  // 仅允许可选的前置 &（不允许 body & 这类逆向作用域逃逸）
  if (sel.includes("&") && !/^&(?:\s|[.#:[>]|$)/.test(sel)) return null;
  if (sel.indexOf("&", 1) !== -1) return null;
  if (!hasBalancedParens(sel)) return null;
  return sel;
}

/**
 * 净化行内 style 属性（供 sanitizeResumeHtml、StyledBox、StyledSpan 统一复用）。
 * 逐条解析并白名单放行安全声明，阻断 url() / image-set() / expression() / position:fixed / 反斜杠绕过。
 */
export function sanitizeInlineStyle(raw: string | null | undefined): string {
  if (!raw) return "";
  const stripped = stripCssComments(raw.slice(0, 2_000));
  const cleaned: string[] = [];
  for (const part of splitTopLevel(stripped, ";")) {
    const decl = sanitizeCssDeclaration(part);
    if (decl) cleaned.push(decl);
  }
  return cleaned.join("; ");
}

/**
 * 结构化解析并重序列化自定义 CSS（保留给内置模板与未来 AI 原生样式写入）：
 * 1. 词法级剥离注释，拒绝所有反斜杠转义与 `<` 标签起始（杜绝 `</sty<!---->le>` 逃逸）；
 * 2. 仅接受成对闭合的顶层 `selector { declarations }` 规则，丢弃所有 `@import/@font-face` 与孤立 `}`（杜绝跳出 `.cv-page-a4` 作用域）；
 * 3. 逐条校验选择器与声明，保留 `linear-gradient`、`color-mix`、`calc`、`var`、`::marker`、`>` 等现代 CSS 排版能力。
 */
export function sanitizeCustomCss(css: string): string {
  if (!css) return "";
  const source = stripCssComments(css.slice(0, MAX_CUSTOM_CSS_CHARS));
  const rules: string[] = [];
  const len = source.length;
  let i = 0;

  while (i < len && rules.length < MAX_CUSTOM_CSS_RULES) {
    while (i < len && /\s/.test(source[i])) i += 1;
    if (i >= len) break;

    // 丢弃任何孤立闭合花括号或分号，防止作用域逃逸
    if (source[i] === "}" || source[i] === ";") {
      i += 1;
      continue;
    }

    // 跳过所有 @ 规则（@import / @charset / @font-face / @media 等）
    if (source[i] === "@") {
      let quote: '"' | "'" | null = null;
      let braceDepth = 0;
      while (i < len) {
        const ch = source[i];
        if (quote) {
          if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'") {
          quote = ch;
        } else if (ch === "{") {
          braceDepth += 1;
        } else if (ch === "}") {
          braceDepth -= 1;
          if (braceDepth <= 0) {
            i += 1;
            break;
          }
        } else if (ch === ";" && braceDepth === 0) {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }

    // 读取 selector 直到 '{'
    const selStart = i;
    let quote: '"' | "'" | null = null;
    while (i < len) {
      const ch = source[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === "{" || ch === "}") {
        break;
      }
      i += 1;
    }
    if (i >= len || source[i] !== "{") {
      i += 1;
      continue;
    }
    const rawSelector = source.slice(selStart, i);
    i += 1; // 跳过 '{'

    // 读取 declaration block 直到配对的 '}'
    const bodyStart = i;
    let depth = 1;
    quote = null;
    while (i < len && depth > 0) {
      const ch = source[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === "{") {
        depth += 1;
      } else if (ch === "}") {
        depth -= 1;
      }
      i += 1;
    }
    if (depth !== 0) break;
    const rawBody = source.slice(bodyStart, i - 1);

    // 拒绝嵌套花括号（顶层扁平规则足以覆盖所有简历皮肤）
    if (rawBody.includes("{") || rawBody.includes("}")) continue;

    const selectors = splitTopLevel(rawSelector, ",")
      .map(sanitizeSelectorSegment)
      .filter((item): item is string => Boolean(item));
    if (selectors.length === 0) continue;

    const declarations = splitTopLevel(rawBody, ";")
      .map(sanitizeCssDeclaration)
      .filter((item): item is string => Boolean(item));
    if (declarations.length === 0) continue;

    rules.push(
      `${selectors.join(", ")} {\n  ${declarations.join(";\n  ")};\n}`,
    );
  }

  return rules.join("\n");
}

function cleanElementStyleAttr(
  attribs: sanitizeHtml.Attributes,
): sanitizeHtml.Attributes {
  if (!attribs.style) return attribs;
  const safeStyle = sanitizeInlineStyle(attribs.style);
  if (!safeStyle) {
    const { style: _removed, ...rest } = attribs;
    return rest;
  }
  return { ...attribs, style: safeStyle };
}

/**
 * 对简历 section HTML 做严格白名单净化，防存储型 XSS 与行内样式滥用（前后端共用）。
 */
export function sanitizeResumeHtml(html: string): string {
  if (!html) return "";
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: ALLOWED_ATTRIBUTES,
    parser: {
      lowerCaseAttributeNames: false,
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: {
      img: ["http", "https", "data"],
    },
    allowProtocolRelative: false,
    transformTags: {
      "*": (tagName, attribs) => ({
        tagName,
        attribs: cleanElementStyleAttr(attribs),
      }),
      a: (tagName, attribs) => {
        const cleaned = cleanElementStyleAttr(attribs);
        if (cleaned.target === "_blank") {
          cleaned.rel = "noopener noreferrer";
        }
        return { tagName, attribs: cleaned };
      },
      img: (tagName, attribs) => {
        const cleaned = cleanElementStyleAttr(attribs);
        const src = (cleaned.src ?? "").trim();
        // 仅放行站内相对路径（排除协议相对 //）、http(s) 与小体积位图 data URL（防 Base64 绕过 OSS 配额与 SVG XSS）
        const isSafeRelative = src.startsWith("/") && !src.startsWith("//");
        const isSafeHttp =
          src.startsWith("https://") || src.startsWith("http://");
        const isSafeSmallData =
          src.length <= MAX_DATA_IMAGE_CHARS &&
          /^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(src);

        if (!isSafeRelative && !isSafeHttp && !isSafeSmallData) {
          const { src: _removed, ...rest } = cleaned;
          return { tagName, attribs: rest };
        }
        return { tagName, attribs: cleaned };
      },
    },
  });
}
