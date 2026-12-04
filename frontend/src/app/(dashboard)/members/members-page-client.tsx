"use client";
import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { z } from "zod";
import type { Member, PageData } from "@/lib/types";
import { membersApi } from "@/lib/api";
import { useMembers } from "@/lib/hooks";
import { PermissionGate } from "@/components/session";
import {
  Button,
  EmptyState,
  Field,
  inputClass,
  Notice,
  Pager,
} from "@/components/ui";

const schema = z.object({
  full_name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(12),
});
type Form = z.infer<typeof schema>;

export function MembersPageClient({ initial }: { initial: PageData<Member> }) {
  const t = useTranslations("members");
  const tc = useTranslations("common");
  const [page, setPage] = useState(1);
  const query = page > 1 ? `page=${page}` : "";
  const { data, error, mutate, isLoading } = useMembers(
    query,
    query ? undefined : initial,
  );
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { isSubmitting, errors },
  } = useForm<Form>();
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  async function submit(values: Form) {
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues)
        setError(issue.path[0] as keyof Form, { message: issue.message });
      return;
    }
    try {
      await membersApi.create(parsed.data);
      reset();
      await mutate();
      setMessage(t("created"));
      setIsError(false);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : tc("actionFailed"));
      setIsError(true);
    }
  }
  async function remove(id: string) {
    if (!confirm(t("delete") + "?")) return;
    try {
      await membersApi.remove(id);
      await mutate();
      setMessage(t("deleted"));
      setIsError(false);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : tc("actionFailed"));
      setIsError(true);
    }
  }
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted">{t("intro")}</p>
      </div>
      <PermissionGate permission="members.create">
        <form
          onSubmit={handleSubmit(submit)}
          className="grid gap-3 rounded-xl border border-line bg-white p-4 md:grid-cols-[1fr_1fr_1fr_auto]"
        >
          <Field label={t("name")}>
            <input className={inputClass} {...register("full_name")} />
          </Field>
          <Field label={t("email")}>
            <input className={inputClass} type="email" {...register("email")} />
          </Field>
          <Field label={t("password")}>
            <input
              className={inputClass}
              type="password"
              {...register("password")}
            />
          </Field>
          <div className="self-end">
            <Button type="submit" disabled={isSubmitting}>
              {t("create")}
            </Button>
          </div>
          {Object.keys(errors).length > 0 && (
            <Notice error>{Object.values(errors)[0]?.message}</Notice>
          )}
        </form>
      </PermissionGate>
      {message && <Notice error={isError}>{message}</Notice>}
      {error && <Notice error>{error.message}</Notice>}
      {isLoading && !data && <p role="status">{tc("loading")}</p>}
      {data?.items.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {data.items.map((member) => (
            <li
              key={member.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div>
                <Link
                  className="font-semibold text-accent underline"
                  href={`/members/${member.id}`}
                >
                  {member.fullName}
                </Link>
                <p className="text-sm text-muted">{member.user?.email}</p>
              </div>
              <PermissionGate permission="members.delete">
                <Button variant="danger" onClick={() => remove(member.id)}>
                  {t("delete")}
                </Button>
              </PermissionGate>
            </li>
          ))}
        </ul>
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
