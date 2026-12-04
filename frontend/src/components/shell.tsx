"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LogOut, Menu, X } from "lucide-react";
import { create } from "zustand";
import type { ReactNode } from "react";
import { navigation } from "@/config/navigation";
import { authApi } from "@/lib/api";
import type { Me } from "@/lib/types";
import { hasPermission, SessionProvider } from "./session";

const useMenu = create<{ open: boolean; setOpen: (open: boolean) => void }>(
  (set) => ({ open: false, setOpen: (open) => set({ open }) }),
);

export function Shell({ user, children }: { user: Me; children: ReactNode }) {
  const t = useTranslations("common");
  const pathname = usePathname();
  const router = useRouter();
  const { open, setOpen } = useMenu();
  async function signOut() {
    await authApi.logout();
    router.replace("/sign-in");
    router.refresh();
  }
  return (
    <SessionProvider user={user}>
      <div className="min-h-screen bg-canvas text-ink md:grid md:grid-cols-[230px_minmax(0,1fr)]">
        <aside
          className={`${open ? "block" : "hidden"} fixed inset-0 z-30 bg-white p-5 md:sticky md:top-0 md:block md:h-screen md:border-r md:border-line`}
          aria-label="Primary navigation"
        >
          <div className="mb-8 flex items-center justify-between">
            <Link href="/" className="text-xl font-bold tracking-tight">
              {t("appName")}
            </Link>
            <button
              className="md:hidden"
              aria-label={t("closeMenu")}
              onClick={() => setOpen(false)}
            >
              <X />
            </button>
          </div>
          <nav className="space-y-1">
            {navigation
              .filter((item) => hasPermission(user, item.permission) && !(item.key === "members" && user.permissions.find((p) => p.key === "members.read")?.scope === "OWN"))
              .map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={
                      pathname.startsWith(item.href) ? "page" : undefined
                    }
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium ${pathname.startsWith(item.href) ? "bg-teal-50 text-accent" : "text-ink hover:bg-slate-100"}`}
                  >
                    <Icon size={18} aria-hidden="true" />
                    {item.key === "loans" && user.role === "MEMBER" ? t("borrowingHistory") : t(item.key)}
                  </Link>
                );
              })}
          </nav>
          <div className="mt-10 border-t border-line pt-4">
            <p className="mb-3 text-sm text-muted">{user.role}</p>
            <button
              onClick={signOut}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-100"
            >
              <LogOut size={17} aria-hidden="true" />
              {t("signOut")}
            </button>
          </div>
        </aside>
        <div className="min-w-0">
          <header className="flex h-16 items-center border-b border-line bg-white px-5 md:hidden">
            <button aria-label={t("menu")} onClick={() => setOpen(true)}>
              <Menu aria-hidden="true" />
            </button>
            <span className="ml-4 font-bold">{t("appName")}</span>
          </header>
          <main id="main" className="mx-auto max-w-6xl p-5 md:p-8">
            {children}
          </main>
        </div>
      </div>
    </SessionProvider>
  );
}
