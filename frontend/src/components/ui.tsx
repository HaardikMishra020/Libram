"use client";
import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Inbox } from "lucide-react";
import { useTranslations } from "next-intl";

export function Button({
  children,
  variant = "primary",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger";
}) {
  const cls =
    variant === "primary"
      ? "bg-accent text-white hover:bg-teal-800"
      : variant === "danger"
        ? "border border-red-200 text-red-800 hover:bg-red-50"
        : "border border-line bg-white text-ink hover:bg-slate-50";
  return (
    <button
      {...props}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${cls} ${props.className ?? ""}`}
    >
      {children}
    </button>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5 text-sm font-semibold text-ink">
      <span>{label}</span>
      {children}
    </label>
  );
}
export const inputClass =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-ink placeholder:text-muted";
export function Notice({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  const Icon = error ? AlertCircle : CheckCircle2;
  return (
    <p
      role={error ? "alert" : "status"}
      className={`flex items-center gap-2 rounded-lg p-3 text-sm ${error ? "bg-red-50 text-red-800" : "bg-teal-50 text-teal-900"}`}
    >
      <Icon size={17} aria-hidden="true" />
      {children}
    </p>
  );
}
export function EmptyState({ message }: { message?: string }) {
  const t = useTranslations("common");
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line bg-white text-center text-muted">
      <Inbox size={24} aria-hidden="true" />
      <p>{message ?? t("empty")}</p>
    </div>
  );
}
export function Pager({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const t = useTranslations("common");
  return (
    <nav
      aria-label={t("pagination")}
      className="mt-5 flex items-center justify-between gap-3"
    >
      <Button
        variant="secondary"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        {t("previous")}
      </Button>
      <span className="text-sm text-muted">
        {t("page", { page, total: Math.max(1, total) })}
      </span>
      <Button
        variant="secondary"
        disabled={page >= total}
        onClick={() => onPage(page + 1)}
      >
        {t("next")}
      </Button>
    </nav>
  );
}
