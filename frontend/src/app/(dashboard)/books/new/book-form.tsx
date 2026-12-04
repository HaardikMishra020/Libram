"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { z } from "zod";
import { booksApi } from "@/lib/api";
import { Button, Field, inputClass, Notice } from "@/components/ui";

const schema = z.object({
  isbn: z.string().optional(),
  title: z.string().optional(),
  authors: z.string().optional(),
  category: z.string().min(1),
  total_copies: z.coerce.number().int().min(1).max(100),
});
type Form = z.infer<typeof schema>;

export function BookForm() {
  const t = useTranslations("books");
  const tc = useTranslations("common");
  const router = useRouter();
  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    setError,
    formState: { isSubmitting, errors },
  } = useForm<Form>({ defaultValues: { total_copies: 1 } });
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [existingBookId, setExistingBookId] = useState<string | null>(null);
  async function lookup() {
    try {
      const book = await booksApi.lookup(getValues("isbn") ?? "");
      setExistingBookId(book.existingBookId ?? null);
      setValue("title", book.title);
      setValue("authors", book.authors.join(", "));
      setMessage(book.existingBookId ? t("alreadyExists") : book.title);
      setIsError(Boolean(book.existingBookId));
    } catch (error) {
      setExistingBookId(null);
      setMessage(error instanceof Error ? error.message : t("lookupFailed"));
      setIsError(true);
    }
  }
  async function submit(values: Form) {
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues)
        setError(issue.path[0] as keyof Form, { message: issue.message });
      return;
    }
    try {
      const book = await booksApi.create({
        isbn: values.isbn || undefined,
        title: values.title || undefined,
        authors: values.authors
          ?.split(",")
          .map((a) => a.trim())
          .filter(Boolean),
        category: values.category,
        total_copies: Number(values.total_copies),
      });
      router.push(`/books/${book.id}`);
      router.refresh();
    } catch (error) {
      if ((error as Error & { code?: string }).code === "BOOK_EXISTS" && values.isbn) {
        const existing = await booksApi.lookup(values.isbn).catch(() => null);
        setExistingBookId(existing?.existingBookId ?? null);
      }
      setMessage(error instanceof Error ? error.message : tc("actionFailed"));
      setIsError(true);
    }
  }
  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold">{t("create")}</h1>
      <form
        onSubmit={handleSubmit(submit)}
        className="mt-6 space-y-5 rounded-xl border border-line bg-white p-5"
      >
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Field label={t("isbn")}>
              <input className={inputClass} {...register("isbn", { onChange: () => setExistingBookId(null) })} />
            </Field>
          </div>
          <Button type="button" variant="secondary" onClick={lookup}>
            {t("lookup")}
          </Button>
        </div>
        <Field label={t("titleField")}>
          <input className={inputClass} {...register("title")} />
        </Field>
        <Field label={t("authors")}>
          <input className={inputClass} {...register("authors")} />
        </Field>
        <Field label={t("category")}>
          <input className={inputClass} {...register("category")} />
        </Field>
        <Field label={t("copies")}>
          <input
            className={inputClass}
            type="number"
            min="1"
            max="100"
            {...register("total_copies")}
          />
        </Field>
        {(message || Object.keys(errors).length > 0) && (
          <Notice error={isError || Object.keys(errors).length > 0}>
            <span>{message || Object.values(errors)[0]?.message}{existingBookId && <> <Link className="font-semibold underline" href={`/books/${existingBookId}`}>{t("openExisting")}</Link></>}</span>
          </Notice>
        )}
        <Button disabled={isSubmitting} type="submit">
          {t("create")}
        </Button>
      </form>
    </div>
  );
}
