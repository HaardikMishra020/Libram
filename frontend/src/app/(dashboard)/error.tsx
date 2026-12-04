"use client";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useTranslations("common");
  return (
    <div role="alert" className="space-y-4">
      <h1 className="text-2xl font-bold">{t("error")}</h1>
      <Button onClick={reset}>{t("retry")}</Button>
    </div>
  );
}
