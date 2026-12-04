import { redirect } from "next/navigation";
import { serverFetch } from "@/lib/server-fetch";
import type { Me } from "@/lib/types";
import { landingRoute } from "@/lib/routes";

export default async function Home() {
  const user = await serverFetch<Me>("/auth/me");
  redirect(landingRoute(user.landingScreen));
}
