import { serverFetch } from "@/lib/server-fetch";
import type { AuditLog } from "@/lib/types";
import { ActivityPageClient } from "./activity-page-client";

export default async function ActivityPage() {
  const initial = await serverFetch<AuditLog[]>("/audit-logs?limit=50");
  return <ActivityPageClient initial={initial} />;
}
