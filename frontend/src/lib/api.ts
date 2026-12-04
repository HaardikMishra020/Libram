import type { AuditLog, Book, Loan, Me, Member, PageData, Setting } from "./types";

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    credentials: "include",
    ...init,
    headers: {
      ...(init?.body instanceof FormData
        ? {}
        : init?.body
          ? { "Content-Type": "application/json" }
          : {}),
      ...init?.headers,
    },
  });
  const body = (await response.json()) as {
    success: boolean;
    data: T;
    error?: { code: string; message: string };
  };
  if (!response.ok)
    throw Object.assign(new Error(body.error?.message ?? "Request failed"), {
      code: body.error?.code,
    });
  return body.data;
}
const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

export const authApi = {
  signIn: (email: string, password: string) =>
    api("auth/sign-in", json("POST", { email, password })),
  me: () => api<Me>("auth/me"),
  logout: () => api("auth/logout", { method: "POST" }),
};
export const booksApi = {
  list: (query = "") => api<PageData<Book>>(`books${query ? `?${query}` : ""}`),
  get: (id: string) => api<Book>(`books/${id}`),
  lookup: (isbn: string) =>
    api<{ title: string; authors: string[]; existingBookId?: string }>(`books/lookup/${isbn}`),
  create: (body: unknown) => api<Book>("books", json("POST", body)),
  update: (id: string, body: unknown) =>
    api<Book>(`books/${id}`, json("PATCH", body)),
  addCopies: (id: string, count: number) =>
    api<{ added: number }>(`books/${id}/copies`, json("POST", { count })),
  remove: (id: string) => api(`books/${id}`, { method: "DELETE" }),
  cover: (id: string, file: File) => {
    const body = new FormData();
    body.append("file", file);
    return api(`books/${id}/cover`, { method: "POST", body });
  },
};
export const membersApi = {
  list: (query = "") =>
    api<PageData<Member>>(`members${query ? `?${query}` : ""}`),
  create: (body: unknown) => api<Member>("members", json("POST", body)),
  update: (id: string, body: unknown) =>
    api<Member>(`members/${id}`, json("PATCH", body)),
  remove: (id: string) => api(`members/${id}`, { method: "DELETE" }),
};
export const loansApi = {
  list: (query = "") => api<PageData<Loan>>(`loans${query ? `?${query}` : ""}`),
  create: (member_id: string, book_id: string) =>
    api<Loan>("loans", json("POST", { member_id, book_id })),
  close: (id: string, status: "RETURNED" | "LOST") =>
    api<Loan>(`loans/${id}/status`, json("PATCH", { status })),
};
export const settingsApi = {
  list: () => api<Setting[]>("settings"),
  add: (key: string, value: string, effective_at: string) =>
    api<Setting>(
      `settings/${key}/versions`,
      json("POST", { value, effective_at }),
    ),
};
export const auditApi = {
  list: () => api<AuditLog[]>("audit-logs?limit=50"),
};
