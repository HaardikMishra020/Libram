"use client";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useTranslations("common");
  return (
    <div role="alert" className="space-y-3">
      <p>{t("error")}</p>
      <Button onClick={reset}>{t("retry")}</Button>
    </div>
  );
}
