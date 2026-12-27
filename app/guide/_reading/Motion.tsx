"use client";
import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";

function replay(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType === "touch") return;
  const layer = event.currentTarget.querySelector("svg");
  // Restart only the artwork, leaving the photo zoom and image loading alone.
  for (const animation of layer?.getAnimations?.({ subtree: true }) ?? []) {
    animation.currentTime = 0;
    animation.play();
  }
}

export function Motion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const image = el?.querySelector("img");
    if (!el || !image || !window.IntersectionObserver) return;

    let disposed = false;
    const visible = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      visible.disconnect();
      image.decode().then(() => {
        if (!disposed) el.classList.add("run");
      }).catch(() => {});
    }, { threshold: 0.18 });
    visible.observe(el);
    return () => {
      disposed = true;
      visible.disconnect();
    };
  }, []);
  return (
    <div ref={ref} className="motion" onPointerEnter={replay}>
      {children}
    </div>
  );
}
