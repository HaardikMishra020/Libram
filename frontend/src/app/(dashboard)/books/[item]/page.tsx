import { serverFetch } from "@/lib/server-fetch";
import type { Book } from "@/lib/types";
import { BookDetailClient } from "./book-detail-client";

export default async function BookDetailPage({
  params,
}: {
  params: { item: string };
}) {
  const book = await serverFetch<Book>(`/books/${params.item}`);
  return <BookDetailClient initial={book} />;
}
