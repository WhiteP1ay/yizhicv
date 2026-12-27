"use client";

import { code } from "@streamdown/code";
import { defaultRemarkPlugins, Streamdown } from "streamdown";

const plugins = { code };

/**
 * 关闭 remark-gfm 的 singleTilde 特性：避免中文语境里成对的半角波浪号区间
 * （如 "56~60 ... 15~20px"）被误解析成删除线，仅保留标准双波浪 ~~删除线~~。
 */
const remarkPlugins = Object.entries(defaultRemarkPlugins).map(
  ([key, plugin]) => {
    if (key === "gfm" && Array.isArray(plugin)) {
      const [fn, options, ...rest] = plugin;
      const merged =
        options && typeof options === "object"
          ? { ...options, singleTilde: false }
          : { singleTilde: false };
      return [fn, merged, ...rest];
    }
    return plugin;
  },
);

export function AssistantMarkdown({
  text,
  streaming,
}: {
  text: string;
  streaming: boolean;
}) {
  return (
    <Streamdown
      className="ai-markdown max-w-none min-w-0 text-xs leading-relaxed [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
      codeBlockMaxHeight={240}
      controls={{ code: { copy: true, download: false } }}
      isAnimating={streaming}
      lineNumbers
      mode={streaming ? "streaming" : "static"}
      parseIncompleteMarkdown={streaming}
      plugins={plugins}
      remarkPlugins={remarkPlugins as never}
    >
      {text}
    </Streamdown>
  );
}
