"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { authApi } from "@/lib/api";
import { landingRoute } from "@/lib/routes";
import { Button, Field, inputClass, Notice } from "@/components/ui";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
type Form = z.infer<typeof schema>;

export default function SignInPage() {
  const t = useTranslations("signIn");
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Form>();
  const [error, setFormError] = useState("");
  async function submit(values: Form) {
    setFormError("");
    const result = schema.safeParse(values);
    if (!result.success) {
      setError("email", { message: t("invalid") });
      return;
    }
    try {
      await authApi.signIn(result.data.email, result.data.password);
      const user = await authApi.me();
      router.replace(landingRoute(user.landingScreen));
      router.refresh();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : t("invalid"));
    }
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-5">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-7 shadow-[0_10px_30px_rgba(23,33,43,0.08)]">
        <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-muted">{t("description")}</p>
        <form onSubmit={handleSubmit(submit)} className="mt-8 space-y-5">
          <Field label={t("email")}>
            <input
              className={inputClass}
              type="email"
              autoComplete="username"
              {...register("email")}
            />
          </Field>
          <Field label={t("password")}>
            <input
              className={inputClass}
              type="password"
              autoComplete="current-password"
              {...register("password")}
            />
          </Field>
          {(error || errors.email) && (
            <Notice error>{error || errors.email?.message}</Notice>
          )}
          <Button className="w-full" disabled={isSubmitting} type="submit">
            {t("submit")}
          </Button>
        </form>
      </div>
    </main>
  );
}
