import {
  readFile,
  writeFile,
  mkdir,
  rename,
  rm
} from "node:fs/promises";

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

import type { Book } from "./types.js";

const projectRoot = fileURLToPath(
  new URL("../../", import.meta.url)
);

function getDataFilePath(): string {
  return resolve(
    projectRoot,
    process.env.LIBRARY_DATA_PATH ?? "data/books.json"
  );
}

interface StoredBook {
  id: string;
  title: string;
  author: string;
  created_at: string;
  updated_at: string;
}

function isStoredBook(value: unknown): value is StoredBook {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  return (
    "id" in value &&
    typeof value.id === "string" &&
    value.id.trim().length > 0 &&

    "title" in value &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&

    "author" in value &&
    typeof value.author === "string" &&
    value.author.trim().length > 0 &&

    "created_at" in value &&
    typeof value.created_at === "string" &&

    "updated_at" in value &&
    typeof value.updated_at === "string"
  );
}

function toBook(stored: StoredBook): Book {
  return {
    id: stored.id,
    title: stored.title,
    author: stored.author,
    createdAt: stored.created_at,
    updatedAt: stored.updated_at
  };
}

function toStoredBook(book: Book): StoredBook {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    created_at: book.createdAt,
    updated_at: book.updatedAt
  };
}

export async function readBooks(): Promise<Book[]> {
  const dataFilePath = getDataFilePath();

  try {
    const content = await readFile(dataFilePath, "utf8");

    const data: unknown = JSON.parse(content);

    if (!Array.isArray(data) || !data.every(isStoredBook)) {
      throw new Error("Invalid book data in JSON file");
    }

    const books = data.map(toBook);

    const ids = new Set(books.map(book => book.id));

    if (ids.size !== books.length) {
      throw new Error("Duplicate book IDs in JSON file");
    }

    return books;

  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return [];
    }

    throw error;
  }
}

export async function writeBooks(
  books: Book[]
): Promise<void> {
  const dataFilePath = getDataFilePath();
  const directory = dirname(dataFilePath);

  await mkdir(directory, { recursive: true });

  const storedBooks = books.map(toStoredBook);

  const content = JSON.stringify(storedBooks, null, 2);

  const tempFilePath =
    `${dataFilePath}.${randomUUID()}.tmp`;

  try {
    await writeFile(tempFilePath, content, "utf8");

    await rename(tempFilePath, dataFilePath);

  } catch (error) {
    await rm(tempFilePath, { force: true }).catch(() => {});

    throw error;
  }
}