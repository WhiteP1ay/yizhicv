export const REDACTED_AVATAR_SRC = "/images/avatars/avatar-redacted.svg";

const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const ENTITY_OR_CHAR = /&(?:#\d+|#x[\da-fA-F]+|[a-zA-Z]+);|[\s\S]/gu;
const CJK_FULLWIDTH = /[\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff01-\uff60]/u;

/**
 * 将敏感文本替换为等宽占位字符，彻底销毁原始字符并保持排版宽高不偏移：
 * - 中文/全角字符 -> 「某」（保持 1em 全角字宽与中文行高基线）
 * - 数字 -> 「8」（保持等宽数字宽度）
 * - 大/小写英文字母 -> 「X」/「x」（保持西文 x-height 与宽度）
 * - 空格、HTML 实体与常见连接符（@ . - / : ·）原样保留以维持断行一致
 */
export function redactPlainText(text: string): string {
  return text.replace(ENTITY_OR_CHAR, (token) => {
    if (token.length > 1 && token.startsWith("&") && token.endsWith(";")) {
      return token;
    }
    if (CJK_FULLWIDTH.test(token)) return "某";
    if (token >= "0" && token <= "9") return "8";
    if (token >= "A" && token <= "Z") return "X";
    if (token >= "a" && token <= "z") return "x";
    return token;
  });
}

function hasBlurAttr(attrText: string): boolean {
  if (/\bdata-blur\s*=\s*(?:"true"|'true'|true(?=\s|$|\/))/i.test(attrText)) {
    return true;
  }
  const classMatch = attrText.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const classList = (classMatch?.[1] ?? classMatch?.[2] ?? "").split(/\s+/);
  return classList.includes("cv-blur-mark");
}

function stripBlurFromAttrs(attrText: string): string {
  let next = attrText.replace(
    /\s*\bdata-blur\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    "",
  );
  next = next.replace(
    /\bclass\s*=\s*("([^"]*)"|'([^']*)')/i,
    (_full, _quoted, dq, sq) => {
      const classes = String(dq ?? sq ?? "")
        .split(/\s+/)
        .filter((c) => c && c !== "cv-blur-mark");
      return classes.length > 0 ? `class="${classes.join(" ")}"` : "";
    },
  );
  return next;
}

function redactImageTag(attrText: string): string {
  let next = stripBlurFromAttrs(attrText);
  // 移除原始图片地址、说明与存储标记，防止任何隐私泄露
  next = next.replace(/\s*\bsrc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  next = next.replace(/\s*\balt\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  next = next.replace(/\s*\btitle\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  next = next.replace(
    /\s*\bdata-stored\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    "",
  );

  if (/\bclass\s*=\s*(?:"[^"]*"|'[^']*')/i.test(next)) {
    next = next.replace(
      /\bclass\s*=\s*("([^"]*)"|'([^']*)')/i,
      (_full, _quoted, dq, sq) => {
        const classes = String(dq ?? sq ?? "")
          .split(/\s+/)
          .filter(Boolean);
        if (!classes.includes("cv-redacted-image")) {
          classes.push("cv-redacted-image");
        }
        return `class="${classes.join(" ")}"`;
      },
    );
  } else {
    next = `${next} class="cv-redacted-image"`;
  }

  return `<img src="${REDACTED_AVATAR_SRC}" alt="已脱敏图片"${next} />`;
}

function addRedactedSpanAttrs(attrText: string): string {
  const cleaned = stripBlurFromAttrs(attrText);
  const styleMatch = cleaned.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const styleAttr = styleMatch
    ? ` style="${styleMatch[1] ?? styleMatch[2] ?? ""}"`
    : "";
  return `<span class="cv-redacted" aria-label="已脱敏"${styleAttr}>`;
}

/**
 * 服务端真脱敏：
 * - 标记了 data-blur="true" / .cv-blur-mark 的文本节点，内容被替换为等宽占位字符，原始文本不落库也不下发
 * - 标记了 data-blur="true" 的图片，src 替换为匿名模糊剪影占位图，保留 width / alignment 等排版属性
 */
export function redactResumeHtml(html: string): string {
  if (!html) return "";
  const tokens = html.split(/(<[^>]+>)/g);
  const blurStack: boolean[] = [];
  let blurDepth = 0;
  let result = "";

  for (const token of tokens) {
    if (!token) continue;

    if (!token.startsWith("<")) {
      result += blurDepth > 0 ? redactPlainText(token) : token;
      continue;
    }

    // 注释或声明原样跳过
    if (token.startsWith("<!")) {
      result += token;
      continue;
    }

    // 闭合标签
    if (token.startsWith("</")) {
      const openedBlur = blurStack.pop() ?? false;
      if (openedBlur) {
        blurDepth = Math.max(0, blurDepth - 1);
        result += "</span>";
      } else {
        result += token;
      }
      continue;
    }

    const match = token.match(/^<([a-zA-Z0-9-]+)([\s\S]*?)(\/?)>$/);
    if (!match) {
      result += token;
      continue;
    }

    const [, rawTagName, attrText, selfClosing] = match;
    const tagName = rawTagName.toLowerCase();
    const isVoid = Boolean(selfClosing) || VOID_TAGS.has(tagName);
    const isBlurred = hasBlurAttr(attrText);

    if (tagName === "img") {
      if (isBlurred || blurDepth > 0) {
        result += redactImageTag(attrText);
      } else {
        result += token;
      }
      continue;
    }

    if (isVoid) {
      result += token;
      continue;
    }

    if (isBlurred) {
      blurStack.push(true);
      blurDepth += 1;
      result += addRedactedSpanAttrs(attrText);
      continue;
    }

    blurStack.push(false);
    result += token;
  }

  return result;
}

/**
 * 非脱敏公开分享时，清除编辑器内部的紫色脱敏辅助标记，呈现纯净原版简历。
 */
export function stripBlurMarkersHtml(html: string): string {
  if (!html) return "";
  return html.replace(
    /<([a-zA-Z0-9-]+)([\s\S]*?)(\/?)>/g,
    (full, tag, attrs, slash) => {
      if (!hasBlurAttr(attrs)) return full;
      const cleaned = stripBlurFromAttrs(attrs);
      return `<${tag}${cleaned}${slash}>`;
    },
  );
}
