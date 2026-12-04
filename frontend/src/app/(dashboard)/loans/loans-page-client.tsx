"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { AlertTriangle, CheckCircle2, Clock3, Download } from "lucide-react";
import type { Loan, PageData } from "@/lib/types";
import { booksApi, loansApi, membersApi } from "@/lib/api";
import { useLoans } from "@/lib/hooks";
import { formatDate, formatMoney } from "@/lib/format";
import { hasPermission, PermissionGate, useSessionUser } from "@/components/session";
import {
  Button,
  EmptyState,
  Field,
  inputClass,
  Notice,
  Pager,
} from "@/components/ui";
import useSWR from "swr";

const schema = z.object({
  member_id: z.string().uuid(),
  book_id: z.string().uuid(),
});
type Form = z.infer<typeof schema>;

export function LoansPageClient({ initial }: { initial: PageData<Loan> }) {
  const t = useTranslations("loans");
  const tc = useTranslations("common");
  const user = useSessionUser();
  const canManage = hasPermission(user, "loans.manage");
  const [page, setPage] = useState(1);
  const query = page > 1 ? `page=${page}` : "";
  const { data, mutate, error, isLoading } = useLoans(
    query,
    query ? undefined : initial,
  );
  const { data: books } = useSWR(canManage ? "lend-books" : null, () =>
    booksApi.list("limit=100"),
  );
  const { data: members } = useSWR(canManage ? "lend-members" : null, () =>
    membersApi.list("limit=100"),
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
  async function lend(values: Form) {
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      setError("book_id", { message: t("chooseBook") });
      return;
    }
    try {
      await loansApi.create(values.member_id, values.book_id);
      reset();
      await mutate();
      setMessage(t("borrowed"));
      setIsError(false);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : tc("actionFailed"));
      setIsError(true);
    }
  }
  async function close(id: string, status: "RETURNED" | "LOST") {
    try {
      await loansApi.close(id, status);
      await mutate();
      setMessage(status === "RETURNED" ? t("returned") : t("lost"));
      setIsError(false);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : tc("actionFailed"));
      setIsError(true);
    }
  }
  const statusLabel = (status: Loan["status"]) =>
    status === "BORROWED"
      ? t("statusBorrowed")
      : status === "RETURNED"
        ? t("statusReturned")
        : t("statusLost");
  const StatusIcon = ({ status }: { status: Loan["status"] }) =>
    status === "BORROWED" ? (
      <Clock3 size={17} aria-hidden="true" />
    ) : status === "RETURNED" ? (
      <CheckCircle2 size={17} aria-hidden="true" />
    ) : (
      <AlertTriangle size={17} aria-hidden="true" />
    );
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{canManage ? t("title") : t("historyTitle")}</h1>
          <p className="mt-1 text-muted">{canManage ? t("intro") : t("historyIntro")}</p>
        </div>
        <PermissionGate permission="loans.export">
          <a
            href="/api/loans/export"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold"
          >
            <Download size={17} aria-hidden="true" />
            {t("export")}
          </a>
        </PermissionGate>
      </div>
      <PermissionGate permission="loans.manage">
        <form
          onSubmit={handleSubmit(lend)}
          className="grid gap-3 rounded-xl border border-line bg-white p-4 md:grid-cols-[1fr_1fr_auto]"
        >
          <Field label={t("member")}>
            <select
              className={inputClass}
              defaultValue=""
              {...register("member_id")}
            >
              <option value="">{t("chooseMember")}</option>
              {members?.items.map((member) => (
                <option value={member.id} key={member.id}>
                  {member.fullName}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("book")}>
            <select
              className={inputClass}
              defaultValue=""
              {...register("book_id")}
            >
              <option value="">{t("chooseBook")}</option>
              {books?.items.map((book) => (
                <option value={book.id} key={book.id}>
                  {book.title}
                </option>
              ))}
            </select>
          </Field>
          <div className="self-end">
            <Button disabled={isSubmitting} type="submit">
              {t("lend")}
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
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-slate-50 text-muted">
              <tr>
                <th scope="col" className="p-3">{t("book")}</th>
                {canManage && <th scope="col" className="p-3">{t("member")}</th>}
                <th scope="col" className="p-3">{t("borrowedAt")}</th>
                <th scope="col" className="p-3">{t("dueAt")}</th>
                <th scope="col" className="p-3">{tc("status")}</th>
                <th scope="col" className="p-3">{t("fine")}</th>
                {canManage && <th scope="col" className="p-3">{t("actions")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.items.map((loan) => (
                <tr key={loan.id} data-loan-id={loan.id}>
                  <td className="p-3 font-semibold">{loan.copy?.book.title ?? loan.id}</td>
                  {canManage && <td className="p-3">{loan.member?.fullName ?? "—"}</td>}
                  <td className="p-3">{formatDate(loan.borrowedAt)}</td>
                  <td className="p-3">{formatDate(loan.dueAt)}</td>
                  <td className="p-3">
                    <span className={`inline-flex items-center gap-1.5 font-medium ${loan.status === "RETURNED" ? "text-accent" : loan.status === "LOST" ? "text-red-800" : "text-amber-800"}`}>
                      <StatusIcon status={loan.status} />{statusLabel(loan.status)}
                    </span>
                  </td>
                  <td className="p-3">{formatMoney(loan.fineAmount, loan.fineCurrency)}</td>
                  {canManage && <td className="p-3">
                    {loan.status === "BORROWED" && <div className="flex gap-2">
                      <Button variant="secondary" onClick={() => close(loan.id, "RETURNED")}>{t("return")}</Button>
                      <Button variant="danger" onClick={() => close(loan.id, "LOST")}>{t("markLost")}</Button>
                    </div>}
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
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
