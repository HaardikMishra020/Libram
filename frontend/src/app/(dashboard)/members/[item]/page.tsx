import { serverFetch } from "@/lib/server-fetch";
import type { Member } from "@/lib/types";
import { MemberDetailClient } from "./member-detail-client";
export default async function MemberDetailPage({
  params,
}: {
  params: { item: string };
}) {
  const member = await serverFetch<Member>(`/members/${params.item}`);
  return <MemberDetailClient initial={member} />;
}
