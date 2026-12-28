"use client";

import { useCallback, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export interface PrototypeVariantMeta {
  key: string;
  label: string;
}

interface PrototypeSwitcherProps {
  variants: readonly PrototypeVariantMeta[];
  current: string;
}

/**
 * PROTOTYPE: Shared floating bottom-centre variant switcher (gated out of production builds).
 * Updates `?variant=` via router.replace and listens to Left/Right arrows when no text input is focused.
 */
export function PrototypeSwitcher({ variants, current }: PrototypeSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const currentIndex = Math.max(
    0,
    variants.findIndex((v) => v.key === current),
  );
  const currentMeta = variants[currentIndex] ?? variants[0];

  const selectIndex = useCallback(
    (nextIdx: number) => {
      const wrapped = (nextIdx + variants.length) % variants.length;
      const next = variants[wrapped];
      const params = new URLSearchParams(searchParams.toString());
      params.set("variant", next.key);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [variants, searchParams, pathname, router],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        selectIndex(currentIndex - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        selectIndex(currentIndex + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentIndex, selectIndex]);

  if (process.env.NODE_ENV === "production") {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Prototype variant switcher"
      className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-amber-400/50 bg-zinc-950/95 px-3 py-2 font-mono text-xs text-zinc-100 shadow-[0_12px_36px_rgba(0,0,0,0.85)] backdrop-blur-md"
    >
      <button
        type="button"
        onClick={() => selectIndex(currentIndex - 1)}
        aria-label="Previous variant"
        className="flex h-7 w-7 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-amber-300 transition hover:bg-zinc-800"
      >
        ←
      </button>

      <div className="flex items-center gap-2 px-1">
        <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300">
          PROTOTYPE
        </span>
        <span className="whitespace-nowrap font-semibold text-white">
          {currentMeta.key} ({currentMeta.label})
        </span>
      </div>

      <button
        type="button"
        onClick={() => selectIndex(currentIndex + 1)}
        aria-label="Next variant"
        className="flex h-7 w-7 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-amber-300 transition hover:bg-zinc-800"
      >
        →
      </button>
    </div>
  );
}
