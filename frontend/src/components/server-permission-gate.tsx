import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { serverFetch } from "@/lib/server-fetch";
import { landingRoute } from "@/lib/routes";
import type { Me } from "@/lib/types";

export async function ServerPermissionGate({
  permission,
  children,
}: {
  permission: string;
  children: ReactNode;
}) {
  const user = await serverFetch<Me>("/auth/me");
  if (!user.permissions.some((grant) => grant.key === permission))
    redirect(landingRoute(user.landingScreen));
  return <>{children}</>;
}
