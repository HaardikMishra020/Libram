import { serverFetch } from "@/lib/server-fetch";
import type { Book, PageData } from "@/lib/types";
import { BooksPageClient } from "./books-page-client";

export default async function BooksPage() {
  const initial = await serverFetch<PageData<Book>>("/books");
  return <BooksPageClient initial={initial} />;
}
