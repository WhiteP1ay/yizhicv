"use client";

import { Search, X } from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ResumeIconVariant } from "@/components/editor/extensions/resume-icon";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loading } from "@/components/ui/loading";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { SvgElementSpec } from "@/lib/shared/resume-icons";

interface IconItem {
  name: string;
  elements: SvgElementSpec[];
}

interface IconCategory {
  id: string;
  label: string;
}

interface IconApiResponse {
  items: IconItem[];
  total: number;
  catalogTotal: number;
  hasMore: boolean;
  categories: IconCategory[];
}

const PAGE_SIZE = 120;
const SIZE_PRESETS = [12, 14, 16, 18];

export interface IconLibraryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedName?: string;
  variant: ResumeIconVariant;
  size: number;
  onVariantChange: (variant: ResumeIconVariant) => void;
  onSizeChange: (size: number) => void;
  onSelect: (icon: IconItem) => void;
}

export const IconLibraryDialog: React.FC<IconLibraryDialogProps> = ({
  open,
  onOpenChange,
  selectedName,
  variant,
  size,
  onVariantChange,
  onSizeChange,
  onSelect,
}) => {
  const [category, setCategory] = useState("featured");
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState<IconCategory[]>([]);
  const [items, setItems] = useState<IconItem[]>([]);
  const [total, setTotal] = useState(0);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const requestSeqRef = useRef(0);

  // 搜索输入防抖
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(queryInput.trim());
    }, 180);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  const fetchIcons = useCallback(
    async (opts: {
      cat: string;
      q: string;
      offset: number;
      append: boolean;
    }) => {
      const seq = ++requestSeqRef.current;
      if (opts.append) setLoadingMore(true);
      else setLoading(true);

      try {
        const params = new URLSearchParams({
          category: opts.cat,
          offset: String(opts.offset),
          limit: String(PAGE_SIZE),
        });
        if (opts.q) params.set("q", opts.q);

        const response = await fetch(`/api/icons?${params.toString()}`);
        if (!response.ok) return;
        const data = (await response.json()) as IconApiResponse;
        if (seq !== requestSeqRef.current) return;

        if (data.categories?.length) setCategories(data.categories);
        setTotal(data.total);
        setCatalogTotal(data.catalogTotal);
        setHasMore(data.hasMore);
        setItems((current) =>
          opts.append ? [...current, ...data.items] : data.items,
        );
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [],
  );

  // 弹窗打开或分类/搜索词变化时拉取首页
  useEffect(() => {
    if (!open) return;
    void fetchIcons({ cat: category, q: query, offset: 0, append: false });
  }, [open, category, query, fetchIcons]);

  // 触底懒加载下一页，全量 2000+ 丝滑浏览
  useEffect(() => {
    if (!open || !hasMore || loading || loadingMore) return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void fetchIcons({
            cat: category,
            q: query,
            offset: items.length,
            append: true,
          });
        }
      },
      { rootMargin: "120px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [
    open,
    hasMore,
    loading,
    loadingMore,
    category,
    query,
    items.length,
    fetchIcons,
  ]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className="flex h-[min(82vh,640px)] flex-col gap-3 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xl sm:max-w-2xl"
      >
        <DialogHeader className="shrink-0 gap-1">
          <div className="flex items-baseline gap-2">
            <DialogTitle className="text-sm font-semibold text-slate-900">
              图标库
            </DialogTitle>
            {catalogTotal > 0 ? (
              <span className="font-mono text-[11px] text-slate-400">
                共 {catalogTotal.toLocaleString()} 个 Lucide 矢量图标
              </span>
            ) : null}
          </div>
        </DialogHeader>

        {/* 搜索框 */}
        <div className="relative shrink-0">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
            placeholder="搜索中英文关键词，例如：电话 / mail / 学历 / github / star…"
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/75 pr-8 pl-8 text-xs text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-slate-400 focus:bg-white"
          />
          {queryInput ? (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => setQueryInput("")}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
            >
              <X className="size-3" />
            </button>
          ) : null}
        </div>

        {/* 分类栏 */}
        {categories.length > 0 ? (
          <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto pb-0.5">
            {categories.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`h-7 shrink-0 rounded-lg px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
            <span className="ml-auto shrink-0 pl-2 font-mono text-[10px] text-slate-400">
              {total} 个
            </span>
          </div>
        ) : null}

        {/* 图标全量滚动网格 */}
        <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-200/80 bg-slate-50/40 p-2.5">
          {loading && items.length === 0 ? (
            <div className="flex h-full items-center justify-center">
              <Loading />
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              没有找到匹配的图标，换个关键词试试
            </div>
          ) : (
            <>
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 md:grid-cols-10">
                {items.map((icon) => {
                  const active = selectedName === icon.name;
                  return (
                    <button
                      key={icon.name}
                      type="button"
                      title={icon.name}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onSelect(icon);
                        onOpenChange(false);
                      }}
                      className={`group flex aspect-square flex-col items-center justify-center rounded-lg border transition-all cursor-pointer ${
                        active
                          ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                          : "border-transparent bg-white text-slate-700 shadow-2xs ring-1 ring-slate-200/70 hover:border-slate-400 hover:bg-slate-900 hover:text-white"
                      }`}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width={18}
                        height={18}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        {icon.elements.map(([Tag, attrs]) => (
                          <Tag
                            key={`${Tag}-${JSON.stringify(attrs)}`}
                            {...attrs}
                          />
                        ))}
                      </svg>
                    </button>
                  );
                })}
              </div>

              <div
                ref={sentinelRef}
                className="flex items-center justify-center py-4"
              >
                {loadingMore ? (
                  <Loading />
                ) : hasMore ? (
                  <span className="text-[11px] text-slate-400">
                    下滑加载更多…
                  </span>
                ) : (
                  <span className="font-mono text-[10px] text-slate-300">
                    已显示全部 {items.length} 个图标
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* 底部外观快捷设定 */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-500">形态</span>
            <SegmentedControl
              columns={2}
              size="xs"
              className="w-36"
              value={variant}
              options={[
                { value: "plain", label: "纯图标" },
                { value: "circle", label: "圆形徽标" },
              ]}
              onValueChange={(next) =>
                onVariantChange(next as ResumeIconVariant)
              }
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-500">大小</span>
            <SegmentedControl
              columns={4}
              size="xs"
              className="w-44"
              itemClassName="font-mono"
              value={SIZE_PRESETS.includes(size) ? String(size) : null}
              options={SIZE_PRESETS.map((preset) => ({
                value: String(preset),
                label: `${preset}`,
              }))}
              onValueChange={(next) => onSizeChange(Number(next))}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
