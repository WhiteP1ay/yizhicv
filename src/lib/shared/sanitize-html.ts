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

const MAX_CUSTOM_CSS_CHARS = 8_000;

/**
 * 对简历 section HTML 做严格白名单净化，防存储型 XSS（前后端共用）。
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
      img: (tagName, attribs) => {
        const src = (attribs.src ?? "").trim();
        // 仅放行 https/http、站内相对路径与安全位图 data URL，拦截 data:image/svg+xml
        const safe =
          src.startsWith("/") ||
          src.startsWith("https://") ||
          src.startsWith("http://") ||
          /^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(src);
        if (!safe) {
          const { src: _removed, ...rest } = attribs;
          return { tagName, attribs: rest };
        }
        return { tagName, attribs };
      },
    },
  });
}

/**
 * 过滤并收敛用户自定义 CSS：阻断 @import / url() / expression() / 闭合标签注入。
 */
export function sanitizeCustomCss(css: string): string {
  if (!css) return "";
  return css
    .slice(0, MAX_CUSTOM_CSS_CHARS)
    .replace(/<\/?style[^>]*>/gi, "")
    .replace(/<!--|-->/g, "")
    .replace(/@(import|charset|namespace)\b[^;]*;?/gi, "")
    .replace(/url\s*\([^)]*\)/gi, "")
    .replace(/expression\s*\([^)]*\)/gi, "")
    .replace(/(behavior|-moz-binding)\s*:[^;]*(;|$)/gi, "")
    .trim();
}
