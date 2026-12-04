import { serverFetch } from "@/lib/server-fetch";
import type { Setting } from "@/lib/types";
import { SettingsPageClient } from "./settings-page-client";
export default async function SettingsPage() {
  const initial = await serverFetch<Setting[]>("/settings");
  return <SettingsPageClient initial={initial} />;
}
