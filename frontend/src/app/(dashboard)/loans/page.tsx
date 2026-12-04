import { serverFetch } from "@/lib/server-fetch";
import type { Loan, PageData } from "@/lib/types";
import { LoansPageClient } from "./loans-page-client";
export default async function LoansPage() {
  const initial = await serverFetch<PageData<Loan>>("/loans");
  return <LoansPageClient initial={initial} />;
}
