import Link from "next/link";
import { notFound } from "next/navigation";
import type React from "react";
import { Suspense } from "react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Loading } from "@/components/ui/loading";
import { sharedPageHtml } from "@/lib/shared/resume-document";
import { sanitizeCustomCss } from "@/lib/shared/sanitize-html";
import { readResumeShare } from "@/server/shares";

export default function SharePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<ShareFallback />}>
      <ShareRoute params={params} />
    </Suspense>
  );
}

function ShareFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100/90">
      <Loading />
    </div>
  );
}

async function ShareRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const share = await readResumeShare(id);
  if (!share) {
    notFound();
  }

  const { snapshot } = share;
  const { design, pages } = snapshot;
  const safeCss = sanitizeCustomCss(design.customCss ?? "");
  const fontClass =
    design.fontFamily === "serif"
      ? "font-serif"
      : design.fontFamily === "mono"
        ? "font-mono"
        : "font-sans";

  const paperStyle = {
    width: "794px",
    height: "1123px",
    overflow: "clip",
    padding: `${design.pagePadding}mm`,
    fontSize: `${design.fontSize}pt`,
    lineHeight: design.lineHeight,
    color: "#1e293b",
    "--cv-theme": design.themeColor,
    "--cv-line-height": design.lineHeight,
    "--cv-gap": `${design.sectionGap}px`,
    "--cv-page-padding": `${design.pagePadding}mm`,
  } as React.CSSProperties;

  return (
    <div className="cv-editor-shell min-h-screen bg-slate-100/90 flex flex-col">
      <header className="no-print sticky top-0 z-20 flex h-12 items-center border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md">
        <Link
          href="/"
          className="flex items-center gap-1.5 text-xs font-bold text-slate-900 tracking-tight hover:opacity-80 shrink-0"
        >
          <BrandLogo className="size-4.5" />
          <span>一纸简历</span>
        </Link>
      </header>

      <main className="flex-1 overflow-x-auto py-8 px-4">
        <div
          id="cv-print-target"
          className="cv-paper-frame mx-auto flex w-fit flex-col gap-7"
        >
          {safeCss ? (
            <style>{`#cv-print-target .cv-page-a4 { ${safeCss} }`}</style>
          ) : null}

          {pages.map((page) => (
            <div key={page.id} className="cv-page-wrapper">
              <div
                data-resume-page={page.id}
                data-heading-style={design.headingStyle ?? "plain"}
                className={`cv-page-a4 cv-sheet bg-white shadow-2xl relative flex flex-col ${fontClass}`}
                style={paperStyle}
                dangerouslySetInnerHTML={{ __html: sharedPageHtml(page) }}
              />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
