"use client";
import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";

const LoginDialog = dynamic(() => import("@/app/account/LoginDialog"), {
  ssr: false,
});

export function OilDocument({
  href,
  kind,
  children,
}: {
  href: string;
  kind: string;
  children: ReactNode;
}) {
  const [state, set] = useState<"idle" | "checking" | "login" | "error">(
    "idle",
  );
  if (href.startsWith("https://"))
    return (
      <a
        className={"pdf " + kind}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {children}
      </a>
    );
  return (
    <>
      <a
        className={"pdf " + kind}
        href={href}
        aria-busy={state === "checking"}
        onClick={async (e) => {
          e.preventDefault();
          if (state === "checking") return;
          const link = e.currentTarget;
          set("checking");
          try {
            const check = await fetch(href, {
              method: "HEAD",
              cache: "no-store",
            });
            if (!link.isConnected) return;
            if (check.status === 401) return set("login");
            if (!check.ok) throw Error();
            set("idle");
            window.location.assign(link.href);
          } catch {
            set("error");
          }
        }}
      >
        {children}
      </a>
      {state === "login" && (
        <LoginDialog
          close={() => set("idle")}
          logo={document.querySelector<HTMLImageElement>(".word img")?.src}
        />
      )}
      {state === "error" && (
        <small role="alert">
          Документ сейчас недоступен. Попробуйте позже.
        </small>
      )}
    </>
  );
}
