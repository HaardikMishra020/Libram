import { randomUUID } from "node:crypto";

import { readBooks, writeBooks } from "./storage.js";

import type {
  Book,
  CreateBookInput,
  UpdateBookInput
} from "./types.js";

function validateRequiredText(
  value: string,
  fieldName: string
): string {
  const trimmedValue = value.trim();

  if (trimmedValue.length === 0) {
    throw new Error(`${fieldName} cannot be empty`);
  }

  return trimmedValue;
}

export async function addBook(
  input: CreateBookInput
): Promise<Book> {
  const title = validateRequiredText(input.title, "Title");
  const author = validateRequiredText(input.author, "Author");

  const now = new Date().toISOString();

  const book: Book = {
    id: randomUUID(),
    title,
    author,
    createdAt: now,
    updatedAt: now
  };

  const books = await readBooks();

  books.push(book);

  await writeBooks(books);

  return book;
}

export async function listBooks(): Promise<Book[]> {
  return readBooks();
}

export async function searchBooks(
  query: string
): Promise<Book[]> {
  const normalizedQuery =
    validateRequiredText(query, "Query").toLowerCase();

  const books = await readBooks();

  return books.filter(book =>
    book.title.toLowerCase().includes(normalizedQuery) ||
    book.author.toLowerCase().includes(normalizedQuery)
  );
}

export async function editBook(
  id: string,
  input: UpdateBookInput
): Promise<Book> {
  const books = await readBooks();

  const existingBook = books.find(book => book.id === id);

  if (!existingBook) {
    throw new Error(`Book not found: ${id}`);
  }

  if (
    input.title === undefined &&
    input.author === undefined
  ) {
    throw new Error("Provide at least one field to update");
  }

  const updatedBook: Book = {
    ...existingBook,
    updatedAt: new Date().toISOString()
  };

  if (input.title !== undefined) {
    updatedBook.title =
      validateRequiredText(input.title, "Title");
  }

  if (input.author !== undefined) {
    updatedBook.author =
      validateRequiredText(input.author, "Author");
  }

  const updatedBooks = books.map(book =>
    book.id === id ? updatedBook : book
  );

  await writeBooks(updatedBooks);

  return updatedBook;
}

export async function removeBook(
  id: string
): Promise<Book> {
  const books = await readBooks();

  const bookToRemove = books.find(book => book.id === id);

  if (!bookToRemove) {
    throw new Error(`Book not found: ${id}`);
  }

  const remainingBooks = books.filter(
    book => book.id !== id
  );

  await writeBooks(remainingBooks);

  return bookToRemove;
}