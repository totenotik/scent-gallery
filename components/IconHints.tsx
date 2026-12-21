"use client";
import { useEffect, useRef } from "react";

export function IconHints() {
  const hint = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = hint.current!;
    if (!box.showPopover) return;
    let active: HTMLElement | null = null;
    let title = "";
    let timer: number;
    function hide() {
      clearTimeout(timer);
      if (box.matches(":popover-open")) box.hidePopover();
      if (active && title && !active.hasAttribute("title")) active.title = title;
      active = null;
    }
    function enter(event: MouseEvent | FocusEvent) {
      if (event.type==="pointerover" && "pointerType" in event && event.pointerType === "touch") return;
      const el = event.target instanceof Element
        ? event.target.closest<HTMLElement>("button,summary,a,select[title]") : null;
      if (event.type==="click" && (!el?.dataset.rewardHint || el.tagName==="SUMMARY")) return;
      if (!el || el === active || (event.type === "focusin" && !el.matches(":focus-visible"))) return;
      hide();
      const logo = el.dataset.logoHint;
      const reward = el.dataset.rewardHint;
      const label = logo || reward || el.title || (el.querySelector("svg") && el.ariaLabel);
      if (!label) return;
      active = el;
      title = el.title;
      box.classList.toggle("logoHint", !!logo);
      box.classList.toggle("rewardHint", !!reward);
      box.textContent = label;
      if (title && (el.ariaLabel || el.textContent?.trim())) el.removeAttribute("title");
      timer = window.setTimeout(() => {
        if (!el.isConnected || !el.getClientRects().length) return hide();
        const coin = reward && el.querySelector(".rewardAmount > span");
        const r = (coin || el).getBoundingClientRect();
        box.showPopover();
        const w = box.offsetWidth, h = box.offsetHeight;
        let left = r.left + (r.width - w) / 2, top = r.top - h - 7;
        if (reward) {
          const field = el.getBoundingClientRect();
          if (el.tagName === "SUMMARY" && r.right + 8 + w < field.right - 65) {
            left = r.right + 8;
            top = r.top + (r.height - h) / 2;
          } else {
            left = field.left;
            if (el.tagName === "SUMMARY") left = r.left + (r.width - w) / 2;
            top = field.bottom + h + 10 <= innerHeight ? field.bottom + 5 : field.top - h - 5;
          }
          top = Math.max(5, Math.min(innerHeight - h - 5, top));
        } else if (logo && r.bottom + 6 + h <= innerHeight) top = r.bottom + 6;
        else if (top < 5) {
          left = r.left >= w + 12 ? r.left - w - 8 : r.right + 8;
          top = Math.max(5, r.top + (r.height - h) / 2);
        }
        box.style.left = Math.max(5, Math.min(innerWidth - w - 6, left)) + "px";
        box.style.top = top + "px";
      }, event.type==="click" ? 0 : 240);
    }
    function leave(event: PointerEvent | FocusEvent) {
      if (active && !(event.relatedTarget instanceof Node && active.contains(event.relatedTarget))) hide();
    }
    const controller = new AbortController();
    const opts = {signal: controller.signal, capture:true};
    document.addEventListener("click", enter, opts);
    document.addEventListener("pointerover", enter, opts);
    document.addEventListener("focusin", enter, opts);
    document.addEventListener("pointerout", leave, opts);
    document.addEventListener("focusout", leave, opts);
    for (const event of ["pointerdown", "keydown", "scroll", "resize", "blur"])
      window.addEventListener(event, hide, opts);
    return () => { controller.abort(); hide(); };
  }, []);
  return <div ref={hint} className="iconHint" popover="manual" aria-hidden />;
}
