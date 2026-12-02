export interface Book {
  id: string;
  title: string;
  author: string;
  createdAt: string;
  updatedAt: string;
}

export type CreateBookInput = Pick<Book, "title" | "author">;

export type UpdateBookInput = Partial<CreateBookInput>;

export type Currency = "INR" | "USD" | "EUR" | "JPY" | "KWD";

export interface Money {
  amount: string;
  currency: Currency;
}