import Link from "next/link";
import { getTranslations } from "next-intl/server";
export default async function NotFound() {
  const t = await getTranslations("common");
  return (
    <main className="mx-auto max-w-xl p-10">
      <h1 className="text-2xl font-bold">{t("notFound")}</h1>
      <Link className="mt-4 inline-block text-accent underline" href="/books">
        {t("books")}
      </Link>
    </main>
  );
}
