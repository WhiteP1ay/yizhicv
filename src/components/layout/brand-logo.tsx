import { cn } from "cn";
import { useId } from "react";

type BrandLogoProps = {
  /** dark: 深色纸张（适用于浅色背景）；light: 纯白纸张（适用于深色背景） */
  tone?: "dark" | "light";
  className?: string;
};

export function BrandLogo({ tone = "dark", className }: BrandLogoProps) {
  const id = useId();
  const sheetGradientId = `brand-sheet-${id}`;
  const isDark = tone === "dark";

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient
          id={sheetGradientId}
          x1="8"
          y1="3"
          x2="27"
          y2="27"
          gradientUnits="userSpaceOnUse"
        >
          {isDark ? (
            <>
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#090D16" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </>
          )}
        </linearGradient>
      </defs>

      {/* 底层错落薄纸：营造轻盈悬浮层次 */}
      <rect
        x="4.5"
        y="6.5"
        width="18"
        height="22.5"
        rx="3"
        fill={isDark ? "#94A3B8" : "#FFFFFF"}
        fillOpacity={isDark ? "0.35" : "0.24"}
      />

      {/* 主体：悬浮折角 A4 纸（右上留出清晰的负空间折角切口） */}
      <path
        d="M11 3H18.4V8.8C18.4 10.24 19.56 11.4 21 11.4H26.8V24C26.8 25.66 25.46 27 23.8 27H11C9.34 27 8 25.66 8 24V6C8 4.34 9.34 3 11 3Z"
        fill={`url(#${sheetGradientId})`}
      />

      {/* 右上独立折角三角：与纸身保留呼吸感折缝 */}
      <path
        d="M20.6 3.2L26.6 9.2H22.1C21.27 9.2 20.6 8.53 20.6 7.7V3.2Z"
        fill={isDark ? "#475569" : "#CBD5E1"}
      />

      {/* 左对齐极细排版线：长短错落，暗示简历排版 */}
      <rect
        x="11.8"
        y="16.4"
        width="9.4"
        height="1.9"
        rx="0.95"
        fill={isDark ? "#FFFFFF" : "#0F172A"}
        fillOpacity={isDark ? "0.92" : "0.85"}
      />
      <rect
        x="11.8"
        y="20.4"
        width="5.6"
        height="1.9"
        rx="0.95"
        fill={isDark ? "#FFFFFF" : "#0F172A"}
        fillOpacity={isDark ? "0.45" : "0.38"}
      />
    </svg>
  );
}
