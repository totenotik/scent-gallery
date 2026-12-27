"use client";
import { useEffect, useRef, type ReactNode } from "react";

export function Motion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const image = el?.querySelector("img");
    if (!el || !image || !window.IntersectionObserver) return;

    // Closed details have no layout box. Observe their visible headings so
    // the small preview is decoded before the reader opens the article.
    const details = el.closest("details");
    const summary = details?.querySelector("summary");
    const warm = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        image.loading = "eager";
        warm.disconnect();
      }
    }, { rootMargin: "320px 0px" });
    if (summary) warm.observe(summary);

    let disposed = false;
    const visible = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      visible.disconnect();
      image.decode().then(() => {
        if (!disposed && (!details || details.open)) el.classList.add("run");
      }).catch(() => {});
    }, { threshold: 0.18 });
    visible.observe(el);
    const stop = () => {
      if (!details?.open) el.classList.remove("run");
    };
    details?.addEventListener("toggle", stop);
    return () => {
      disposed = true;
      details?.removeEventListener("toggle", stop);
      warm.disconnect();
      visible.disconnect();
    };
  }, []);
  return <div ref={ref} className="motion">{children}</div>;
}
