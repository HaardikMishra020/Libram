"use client";
import { useTranslations } from "next-intl";
import useSWR from "swr";
import { auditApi } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { AuditLog } from "@/lib/types";
import { EmptyState, Notice } from "@/components/ui";

export function ActivityPageClient({ initial }: { initial: AuditLog[] }) {
  const t = useTranslations("activity");
  const { data, error } = useSWR("activity", auditApi.list, { fallbackData: initial });
  return <div className="space-y-6">
    <div><h1 className="text-3xl font-bold">{t("title")}</h1><p className="mt-1 text-muted">{t("intro")}</p></div>
    {error && <Notice error>{error.message}</Notice>}
    {data?.length ? <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full min-w-[650px] text-left text-sm">
        <thead className="bg-slate-50 text-muted"><tr>
          <th scope="col" className="p-3">{t("time")}</th>
          <th scope="col" className="p-3">{t("actor")}</th>
          <th scope="col" className="p-3">{t("action")}</th>
          <th scope="col" className="p-3">{t("record")}</th>
        </tr></thead>
        <tbody className="divide-y divide-line">{data.map((entry) => <tr key={entry.id}>
          <td className="p-3">{formatDateTime(entry.createdAt)}</td>
          <td className="p-3">{entry.actor?.email ?? "—"}</td>
          <td className="p-3">{entry.action}</td>
          <td className="p-3">{entry.resourceType}{entry.resourceId ? ` · ${entry.resourceId.slice(0, 8)}` : ""}</td>
        </tr>)}</tbody>
      </table>
    </div> : <EmptyState message={t("empty")} />}
  </div>;
}
