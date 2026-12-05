"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { z } from "zod";
import type { Setting } from "@/lib/types";
import { settingsApi } from "@/lib/api";
import { useSettings } from "@/lib/hooks";
import { formatDateTime, formatMoney } from "@/lib/format";
import { PermissionGate } from "@/components/session";
import { Button, EmptyState, Field, inputClass, Notice } from "@/components/ui";

const schema = z.object({
  key: z.string().min(1),
  value: z.string().min(1),
  effective_at: z.string().min(1),
});
type Form = z.infer<typeof schema>;

export function SettingsPageClient({ initial }: { initial: Setting[] }) {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const { data, mutate, error, isLoading } = useSettings(initial);
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<Form>();
  const [message, setMessage] = useState("");
  async function submit(values: Form) {
    const parsed = schema.safeParse(values);
    if (!parsed.success) return;
    try {
      await settingsApi.add(
        values.key,
        values.value,
        new Date(values.effective_at).toISOString(),
      );
      await mutate();
      reset();
      setMessage(t("saved"));
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : tc("actionFailed"));
    }
  }
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted">{t("intro")}</p>
      </div>
      {message && <Notice>{message}</Notice>}
      {error && <Notice error>{error.message}</Notice>}
      {isLoading && !data && <p role="status">{tc("loading")}</p>}
      {data?.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {data.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-2 p-4"
            >
              <span className="font-medium">
                {row.key.replaceAll("_", " ")}
              </span>
              <span className="text-sm text-muted">
                {row.key === "fine_per_day"
                  ? formatMoney(row.value)
                  : row.value}{" "}
                · {formatDateTime(row.effectiveAt)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        !isLoading && <EmptyState message={t("empty")} />
      )}
      <PermissionGate permission="settings.edit">
        <form
          onSubmit={handleSubmit(submit)}
          className="grid gap-3 rounded-xl border border-line bg-white p-4 md:grid-cols-[1fr_1fr_1fr_auto]"
        >
          <Field label={t("title")}>
            <select className={inputClass} {...register("key")}>
              {data?.map((row) => (
                <option key={row.key} value={row.key}>
                  {row.key.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("value")}>
            <input className={inputClass} {...register("value")} />
          </Field>
          <Field label={t("effective")}>
            <input
              className={inputClass}
              type="datetime-local"
              {...register("effective_at")}
            />
          </Field>
          <div className="self-end">
            <Button type="submit" disabled={isSubmitting}>
              {t("newVersion")}
            </Button>
          </div>
        </form>
      </PermissionGate>
    </div>
  );
}
