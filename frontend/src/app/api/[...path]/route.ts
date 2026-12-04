import { NextRequest } from "next/server";

async function forward(
  request: NextRequest,
  { params }: { params: { path: string[] } },
) {
  const base = process.env.API_URL ?? "http://127.0.0.1:3000/api/v1";
  const upstream = await fetch(
    `${base}/${params.path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`,
    {
      method: request.method,
      headers: {
        Cookie: request.headers.get("cookie") ?? "",
        "X-Forwarded-Proto":
          request.headers.get("x-forwarded-proto") === "https" ? "https" : "http",
        ...(request.headers.get("content-type")
          ? { "Content-Type": request.headers.get("content-type")! }
          : {}),
      },
      body: ["GET", "HEAD"].includes(request.method)
        ? undefined
        : await request.arrayBuffer(),
      cache: "no-store",
    },
  );
  const headers = new Headers();
  for (const key of ["content-type", "content-disposition", "set-cookie"]) {
    const value = upstream.headers.get(key);
    if (value) headers.set(key, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}

export const GET = forward;
export const POST = forward;
export const PATCH = forward;
export const DELETE = forward;
