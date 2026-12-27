"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// Keep the real img, srcset and alt in the HTML. Without scripting (or support
// for the media query) the browser uses the regular lazy image directly.
const transparent = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";

export function NearPicture({ children, row = false }: { children: ReactNode; row?: boolean }) {
  const ref = useRef<HTMLPictureElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const picture = ref.current;
    const target = row ? picture?.closest(".listingCard") : picture?.parentElement;
    if (!picture || !target) return;
    const observed = target;
    if (!window.IntersectionObserver) {
      const timer = window.setTimeout(() => setReady(true), 0);
      return () => window.clearTimeout(timer);
    }
    let observer: IntersectionObserver;
    let size: ResizeObserver | undefined;
    function stop() {
      observer?.disconnect();
      size?.disconnect();
    }
    function watch(margin: number) {
      observer?.disconnect();
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          stop();
          setReady(true);
        }
      }, { rootMargin: Math.ceil(margin) + "px 0px" });
      observer.observe(observed);
    }
    if (row && window.ResizeObserver) {
      // The grid, compact view and list have different row heights.
      size = new ResizeObserver(([entry]) => watch(entry.contentRect.height + 24));
      size.observe(target);
    } else {
      watch(500);
    }
    return stop;
  }, [row]);

  return (
    <picture ref={ref} style={{ display: "contents" }}>
      {!ready && <source style={{ display: "none" }} media="(scripting: enabled)" srcSet={transparent} />}
      {children}
    </picture>
  );
}
