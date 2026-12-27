"use client";

import { Search, X } from "lucide-react";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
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
  categories: string[];
  keywords: string;
}

interface IconCategory {
  id: string;
  label: string;
}

interface RawCatalogPayload {
  categories: IconCategory[];
  items: Array<{
    n: string;
    e: SvgElementSpec[];
    c: string[];
    k?: string;
  }>;
}

interface LoadedCatalog {
  categories: IconCategory[];
  items: IconItem[];
}

let cachedCatalog: LoadedCatalog | null = null;
let catalogPromise: Promise<LoadedCatalog> | null = null;

function loadStaticIconCatalog(): Promise<LoadedCatalog> {
  if (cachedCatalog) return Promise.resolve(cachedCatalog);
  if (catalogPromise) return catalogPromise;
  catalogPromise = fetch("/icons-catalog.json")
    .then(async (response) => {
      if (!response.ok) throw new Error("图标库加载失败");
      const raw = (await response.json()) as RawCatalogPayload;
      const items: IconItem[] = (raw.items ?? []).map((item) => ({
        name: item.n,
        elements: item.e,
        categories: item.c ?? [],
        keywords:
          `${item.n} ${item.n.replace(/-/g, " ")}${item.k ? ` ${item.k}` : ""}`.toLowerCase(),
      }));
      cachedCatalog = { categories: raw.categories ?? [], items };
      return cachedCatalog;
    })
    .catch((err) => {
      catalogPromise = null;
      throw err;
    });
  return catalogPromise;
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
  onSelect: (icon: { name: string; elements: SvgElementSpec[] }) => void;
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
  const [catalog, setCatalog] = useState<LoadedCatalog | null>(cachedCatalog);
  const [loading, setLoading] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(queryInput.trim().toLowerCase());
      setVisibleCount(PAGE_SIZE);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  useEffect(() => {
    if (!open || catalog) return;
    let cancelled = false;
    setLoading(true);
    void loadStaticIconCatalog()
      .then((loaded) => {
        if (!cancelled) setCatalog(loaded);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, catalog]);

  const filtered = useMemo(() => {
    if (!catalog) return [];
    const effectiveCategory =
      query && category === "featured" ? "all" : category;
    return catalog.items.filter((item) => {
      if (
        effectiveCategory !== "all" &&
        !item.categories.includes(effectiveCategory)
      ) {
        return false;
      }
      if (!query) return true;
      return item.keywords.includes(query);
    });
  }, [catalog, category, query]);

  const visibleItems = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount],
  );
  const hasMore = visibleItems.length < filtered.length;

  useEffect(() => {
    if (!open || !hasMore) return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((count) => count + PAGE_SIZE);
        }
      },
      { rootMargin: "120px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [open, hasMore]);

  const categories = catalog?.categories ?? [];
  const catalogTotal = catalog?.items.length ?? 0;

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
                  onClick={() => {
                    setCategory(cat.id);
                    setVisibleCount(PAGE_SIZE);
                  }}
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
              {filtered.length} 个
            </span>
          </div>
        ) : null}

        {/* 图标全量滚动网格 */}
        <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-200/80 bg-slate-50/40 p-2.5">
          {loading && !catalog ? (
            <div className="flex h-full items-center justify-center">
              <Loading />
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              没有找到匹配的图标，换个关键词试试
            </div>
          ) : (
            <>
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 md:grid-cols-10">
                {visibleItems.map((icon) => {
                  const active = selectedName === icon.name;
                  return (
                    <button
                      key={icon.name}
                      type="button"
                      title={icon.name}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onSelect({
                          name: icon.name,
                          elements: icon.elements,
                        });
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
                {hasMore ? (
                  <span className="text-[11px] text-slate-400">
                    下滑加载更多…
                  </span>
                ) : (
                  <span className="font-mono text-[10px] text-slate-300">
                    已显示全部 {visibleItems.length} 个图标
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
