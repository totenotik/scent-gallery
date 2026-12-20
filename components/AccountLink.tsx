"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserRound } from "lucide-react";
const LoginDialog = dynamic(() => import("@/app/account/LoginDialog"), {
  ssr: false,
});
export function AccountLink({ mobile = false }: { mobile?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <>
      <Link
        title="Личный кабинет" href="/account"
        prefetch={false}
        aria-busy={busy}
        className={mobile ? "mobileText" : "profileLink"}
        aria-label={mobile ? "Кабинет" : "Личный кабинет"}
        onClick={async (e) => {
          if (
            e.ctrlKey ||
            e.shiftKey ||
            e.metaKey ||
            e.altKey ||
            e.button !== 0
          )
            return;
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          try {
            const r = await fetch("/api/profile", { cache: "no-store" });
            if (!r.ok || (await r.json())) router.push("/account");
            else setOpen(true);
          } catch {
            router.push("/account");
          } finally {
            setBusy(false);
          }
        }}
      >
        <UserRound />
        {mobile && "Кабинет"}
      </Link>
      {open && (
        <LoginDialog
          close={() => setOpen(false)}
          logo={document.querySelector<HTMLImageElement>(".word img")?.src}
        />
      )}
    </>
  );
}
