"use client";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import type { Book, PageData } from "@/lib/types";
import { useBooks } from "@/lib/hooks";
import {
  Button,
  EmptyState,
  Field,
  inputClass,
  Notice,
  Pager,
} from "@/components/ui";
import { PermissionGate } from "@/components/session";

export function BooksPageClient({ initial }: { initial: PageData<Book> }) {
  const t = useTranslations("books");
  const tc = useTranslations("common");
  const [filters, setFilters] = useState({
    search: "",
    author: "",
    category: "",
  });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);
  const params = new URLSearchParams();
  if (page > 1) params.set("page", String(page));
  for (const [key, value] of Object.entries(applied))
    if (value.trim()) params.set(key, value.trim());
  const query = params.toString();
  const { data, error, isLoading } = useBooks(
    query,
    query ? undefined : initial,
  );
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
          <p className="mt-1 text-muted">{t("intro")}</p>
        </div>
        <PermissionGate permission="books.create">
          <Link
            href="/books/new"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white"
          >
            <Plus size={17} aria-hidden="true" />
            {t("add")}
          </Link>
        </PermissionGate>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setApplied(filters);
        }}
        className="grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
      >
        <Field label={t("search")}>
          <input
            className={inputClass}
            value={filters.search}
            onChange={(event) =>
              setFilters({ ...filters, search: event.target.value })
            }
          />
        </Field>
        <Field label={t("authorFilter")}>
          <input
            className={inputClass}
            value={filters.author}
            onChange={(event) =>
              setFilters({ ...filters, author: event.target.value })
            }
          />
        </Field>
        <Field label={t("categoryFilter")}>
          <input
            className={inputClass}
            value={filters.category}
            onChange={(event) =>
              setFilters({ ...filters, category: event.target.value })
            }
          />
        </Field>
        <div className="self-end">
          <Button type="submit">{t("apply")}</Button>
        </div>
      </form>
      {error && <Notice error>{error.message}</Notice>}
      {isLoading && !data && <p role="status">{tc("loading")}</p>}
      {data?.items.length ? (
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          <ul className="divide-y divide-line">
            {data.items.map((book) => (
              <li key={book.id}>
                <Link
                  className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-slate-50"
                  href={`/books/${book.id}`}
                >
                  <span>
                    <strong className="block">{book.title}</strong>
                    <span className="text-sm text-muted">
                      {book.authors.join(", ")} · {book.category}
                    </span>
                  </span>
                  <span className="text-sm text-muted">
                    {book._count?.copies ?? book.copies?.length ?? 0}{" "}
                    {t("copies").toLowerCase()}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        !isLoading && <EmptyState message={t("empty")} />
      )}
      {data && (
        <Pager
          page={data.pagination.page}
          total={data.pagination.total_pages}
          onPage={setPage}
        />
      )}
    </div>
  );
}
