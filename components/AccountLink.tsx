"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserRound } from "lucide-react";
const AccountMenu = dynamic(() => import("./AccountMenu"), { ssr: false });
const LoginDialog = dynamic(() => import("@/app/account/LoginDialog"), {
  ssr: false,
});
export function AccountLink({ mobile = false }: { mobile?: boolean }) {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<{
    client: boolean;
    staff: boolean;
    anchor: HTMLElement;
  }>();
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <>
      <Link
        title="Личный кабинет"
        href="/account"
        prefetch={false}
        aria-busy={busy}
        aria-haspopup="dialog"
        aria-expanded={!!menu || open}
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
          const anchor = e.currentTarget;
          setBusy(true);
          try {
            const r = await fetch("/api/profile?menu=1", { cache: "no-store" });
            if (!r.ok) throw Error();
            const data = await r.json();
            if (!anchor.isConnected) return;
            if (data?.client || data?.staff) setMenu({ ...data, anchor });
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
      {menu && <AccountMenu {...menu} close={() => setMenu(undefined)} />}
      {open && (
        <LoginDialog
          close={() => setOpen(false)}
          logo={document.querySelector<HTMLImageElement>(".word img")?.src}
        />
      )}
    </>
  );
}
