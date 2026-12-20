"use client";
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const id = 115225822;
const src = "https://mc.yandex.ru/metrika/tag.js?id=115225822";
type Counter = ((...args: unknown[]) => void) & { a?: unknown[][]; l?: number };
declare global {
  interface Window {
    ym?: Counter;
    dataLayer?: unknown[];
  }
}
let current = "";
function start() {
  window.dataLayer ??= [];
  if (!window.ym) {
    const queue: Counter = (...args) => {
      (queue.a ??= []).push(args);
    };
    queue.l = Date.now();
    window.ym = queue;
  }
  if (!document.querySelector('script[src="' + src + '"]')) {
    const tag = document.createElement("script");
    tag.async = true;
    tag.fetchPriority = "low";
    tag.src = src;
    document.head.appendChild(tag);
  }
  window.ym(id, "init", {
    ssr: true,
    webvisor: true,
    clickmap: true,
    ecommerce: "dataLayer",
    referrer: document.referrer,
    url: location.href,
    accurateTrackBounce: true,
    trackLinks: true,
  });
}
export default function Metrika() {
  const path = usePathname();
  const query = useSearchParams();
  useEffect(() => {
    if (
      location.hostname !== "scentory.ru" &&
      location.hostname !== "www.scentory.ru"
    )
      return;
    if (/^\/(admin|account|api)(\/|$)/.test(path)) {
      if (current) window.ym?.(id, "destruct");
      current = "";
      return;
    }
    const url = location.href;
    if (current === url) return;
    if (!current) start();
    else
      window.ym?.(id, "hit", url, { title: document.title, referer: current });
    current = url;
  }, [path, query]);
  return null;
}
