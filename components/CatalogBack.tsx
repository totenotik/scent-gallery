"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export function CatalogBack({ fallback }: { fallback: string }) {
  return (
    <Link
      href={fallback}
      className="catalogBack"
      onNavigate={(event) => {
        if (history.length < 2) return;
        // The Navigation API also covers client-side transitions and reloads.
        const navigation = (window as Window & {
          navigation?: { currentEntry: { index: number }; entries(): { url?: string }[] };
        }).navigation;
        const previous = navigation
          ? navigation.entries()[navigation.currentEntry.index - 1]?.url
          : document.referrer;
        if (!previous) return;
        const url = new URL(previous);
        if (url.origin !== location.origin ||
          !["/", "/candlescience", "/bases", "/selection"].includes(url.pathname)) return;
        event.preventDefault();
        history.back();
      }}
    >
      <ArrowLeft size={14} aria-hidden /> Назад
    </Link>
  );
}
