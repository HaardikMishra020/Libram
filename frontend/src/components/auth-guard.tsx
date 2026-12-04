import type { ReactNode } from "react";
import { serverFetch } from "@/lib/server-fetch";
import type { Me } from "@/lib/types";
import { Shell } from "./shell";

export async function AuthGuard({ children }: { children: ReactNode }) {
  const user = await serverFetch<Me>("/auth/me");
  return <Shell user={user}>{children}</Shell>;
}
