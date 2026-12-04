import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";

export async function serverFetch<T>(path: string): Promise<T> {
  const base = process.env.API_URL ?? "http://127.0.0.1:3000/api/v1";
  const response = await fetch(`${base}${path}`, {
    headers: { Cookie: cookies().toString() },
    cache: "no-store",
  });
  if (response.status === 401) redirect("/sign-in");
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`API request failed: ${response.status}`);
  const body = (await response.json()) as { data: T };
  return body.data;
}
