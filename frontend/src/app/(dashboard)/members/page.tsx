import { serverFetch } from "@/lib/server-fetch";
import type { Member, PageData } from "@/lib/types";
import { MembersPageClient } from "./members-page-client";
export default async function MembersPage() {
  const initial = await serverFetch<PageData<Member>>("/members");
  return <MembersPageClient initial={initial} />;
}
