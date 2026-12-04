"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Book } from "@/lib/types";
import { booksApi } from "@/lib/api";
import { useBook } from "@/lib/hooks";
import { PermissionGate } from "@/components/session";
import { Button, Field, inputClass, Notice } from "@/components/ui";

export function BookDetailClient({ initial }: { initial: Book }) {
  const t = useTranslations("books");
  const tc = useTranslations("common");
  const router = useRouter();
  const { data: book, mutate } = useBook(initial.id, initial);
  const [title, setTitle] = useState(initial.title);
  const [authors, setAuthors] = useState(initial.authors.join(", "));
  const [category, setCategory] = useState(initial.category);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [copiesToAdd, setCopiesToAdd] = useState(1);
  async function update() {
    try {
      await booksApi.update(initial.id, {
        title,
        authors: authors
          .split(",")
          .map((name) => name.trim())
          .filter(Boolean),
        category,
      });
      await mutate();
      setMessage(t("updated"));
      setIsError(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : tc("actionFailed"));
      setIsError(true);
    }
  }
  async function upload() {
    if (!file) return;
    try {
      await booksApi.cover(initial.id, file);
      await mutate();
      setMessage(t("uploaded"));
      setIsError(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : tc("actionFailed"));
      setIsError(true);
    }
  }
  async function addCopies() {
    try {
      await booksApi.addCopies(initial.id, copiesToAdd);
      await mutate();
      setCopiesToAdd(1);
      setMessage(t("copiesAdded"));
      setIsError(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : tc("actionFailed"));
      setIsError(true);
    }
  }
  async function remove() {
    if (!confirm(t("confirmDelete"))) return;
    try {
      await booksApi.remove(initial.id);
      router.push("/books");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : tc("actionFailed"));
      setIsError(true);
    }
  }
  if (!book) return null;
  return (
    <div className="space-y-6">
      <Link
        href="/books"
        className="text-sm font-semibold text-accent underline"
      >
        {t("back")}
      </Link>
      <div className="grid gap-6 md:grid-cols-[1fr_220px]">
        <div>
          <h1 className="text-3xl font-bold">{book.title}</h1>
          <p className="mt-2 text-muted">{book.authors.join(", ")}</p>
          <dl className="mt-6 grid gap-4 rounded-xl border border-line bg-white p-5 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted">{t("isbn")}</dt>
              <dd>{book.isbn ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">{t("category")}</dt>
              <dd>{book.category}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">{t("copies")}</dt>
              <dd>{book.copies?.length ?? 0}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">{t("available")}</dt>
              <dd>
                {book.copies?.filter((copy) => copy.status === "AVAILABLE")
                  .length ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted">{t("borrowed")}</dt>
              <dd>{book.copies?.filter((copy) => copy.status === "BORROWED").length ?? 0}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">{t("lost")}</dt>
              <dd>{book.copies?.filter((copy) => copy.status === "LOST").length ?? 0}</dd>
            </div>
          </dl>
        </div>
        <div className="overflow-hidden rounded-xl border border-line bg-white p-4">
          {book.coverKey ? (
            <img
              alt={book.title}
              className="mx-auto max-h-72 object-contain"
              src={`/api/books/${book.id}/cover`}
            />
          ) : (
            <div className="flex h-56 items-center justify-center text-center text-muted">
              {t("noCover")}
            </div>
          )}
        </div>
      </div>
      <PermissionGate permission="books.edit">
        <div className="space-y-4 rounded-xl border border-line bg-white p-5">
          <h2 className="text-xl font-semibold">{t("edit")}</h2>
          <div className="max-w-sm">
            <Field label={t("titleField")}>
              <input
                className={inputClass}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </Field>
          </div>
          <div className="max-w-sm">
            <Field label={t("authors")}>
              <input
                className={inputClass}
                value={authors}
                onChange={(event) => setAuthors(event.target.value)}
              />
            </Field>
          </div>
          <div className="max-w-sm">
            <Field label={t("category")}>
              <input
                className={inputClass}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              />
            </Field>
          </div>
          <Button onClick={update}>{t("edit")}</Button>
          <div className="border-t border-line pt-4">
            <h3 className="mb-3 font-semibold">{t("addCopies")}</h3>
            <div className="flex max-w-xs items-end gap-3">
              <Field label={t("newCopies")}>
                <input className={inputClass} type="number" min="1" max="100" value={copiesToAdd} onChange={(event) => setCopiesToAdd(Number(event.target.value))} />
              </Field>
              <Button onClick={addCopies} disabled={!Number.isInteger(copiesToAdd) || copiesToAdd < 1 || copiesToAdd > 100}>{t("addCopies")}</Button>
            </div>
          </div>
          <div className="max-w-sm">
            <Field label={t("cover")}>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </Field>
          </div>
          <Button variant="secondary" disabled={!file} onClick={upload}>
            {t("upload")}
          </Button>
        </div>
      </PermissionGate>
      <PermissionGate permission="books.delete">
        <Button variant="danger" onClick={remove}>
          {t("delete")}
        </Button>
      </PermissionGate>
      {message && <Notice error={isError}>{message}</Notice>}
    </div>
  );
}
