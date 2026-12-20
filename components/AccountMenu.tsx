"use client";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import Sidebar from "@/app/account/Sidebar";
import "./account-menu.css";

export default function AccountMenu({
  client,
  staff,
  anchor,
  close,
}: {
  client: boolean;
  staff: boolean;
  anchor: HTMLElement;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { pathname, search } = window.location;
  const params = new URLSearchParams(search);
  const id =
    staff && pathname === "/admin/orders" ? params.get("client") : null;
  const managing = staff && !id && (pathname.startsWith("/admin") || !client);
  const prefix = id
    ? "/admin/orders?client=" + encodeURIComponent(id) + "&tab="
    : client && !managing
      ? "/account?tab="
      : "/admin/orders?client=preview&tab=";
  const active = managing
    ? pathname === "/admin/users"
      ? "users"
      : "inbox"
    : id || pathname === "/account"
      ? params.get("tab") || "overview"
      : "";
  useEffect(() => {
    const el = ref.current!;
    function position() {
      const r = anchor.getBoundingClientRect();
      const below = r.top < innerHeight / 2;
      el.style.right =
        Math.max(
          12,
          Math.min(innerWidth - el.offsetWidth - 12, innerWidth - r.right),
        ) + "px";
      el.style.top = below ? Math.max(12, r.bottom + 10) + "px" : "auto";
      el.style.bottom = below
        ? "auto"
        : Math.max(12, innerHeight - r.top + 10) + "px";
    }
    el.showModal();
    position();
    window.addEventListener("resize", position);
    return () => {
      window.removeEventListener("resize", position);
      el.close();
    };
  }, [anchor]);
  return createPortal(
    <dialog
      ref={ref}
      className="accountPopup"
      aria-label="Личный кабинет"
      onCancel={close}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest("a")) close();
        if (target === e.currentTarget) {
          const r = target.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <div className="accountTitle">
        Личный кабинет
        <button
          type="button"
          aria-label="Закрыть"
          title="Закрыть"
          onClick={close}
        >
          <X size={19} />
        </button>
      </div>
      <Sidebar
        popup
        staff={managing}
        canManage={staff}
        preview={!!id}
        prefix={prefix}
        active={active}
      />
    </dialog>,
    document.body,
  );
}
