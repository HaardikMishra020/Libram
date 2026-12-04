"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Member } from "@/lib/types";
import { membersApi } from "@/lib/api";
import { PermissionGate } from "@/components/session";
import { Button, Field, inputClass, Notice } from "@/components/ui";

export function MemberDetailClient({ initial }: { initial: Member }) {
  const t = useTranslations("members");
  const tc = useTranslations("common");
  const [name, setName] = useState(initial.fullName ?? "");
  const [message, setMessage] = useState("");
  async function save() {
    try {
      await membersApi.update(initial.id, { full_name: name });
      setMessage(t("updated"));
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : tc("actionFailed"));
    }
  }
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold">{initial.fullName}</h1>
      <p className="text-muted">{initial.user?.email}</p>
      <PermissionGate permission="members.edit">
        <div className="space-y-4 rounded-xl border border-line bg-white p-5">
          <Field label={t("name")}>
            <input
              className={inputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Button onClick={save}>{t("edit")}</Button>
        </div>
      </PermissionGate>
      {message && <Notice>{message}</Notice>}
    </div>
  );
}
