import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  addBook,
  listBooks,
  searchBooks,
  editBook,
  removeBook
} from "../src/books.js";

let testDirectory: string;
let previousDataPath: string | undefined;

beforeEach(async () => {
  previousDataPath = process.env.LIBRARY_DATA_PATH;

  testDirectory = await mkdtemp(
    join(tmpdir(), "library-books-")
  );

  process.env.LIBRARY_DATA_PATH = join(
    testDirectory,
    "books.json"
  );
});

afterEach(async () => {
  if (previousDataPath === undefined) {
    delete process.env.LIBRARY_DATA_PATH;
  } else {
    process.env.LIBRARY_DATA_PATH = previousDataPath;
  }

  await rm(testDirectory, {
    recursive: true,
    force: true
  });
});

test("lists an empty library", async () => {
  assert.deepEqual(await listBooks(), []);
});

test("adds and persists a book", async () => {
  const book = await addBook({
    title: "Clean Code",
    author: "Robert Martin"
  });

  assert.ok(book.id);
  assert.equal(book.title, "Clean Code");
  assert.equal(book.author, "Robert Martin");

  assert.equal(book.createdAt, book.updatedAt);

  assert.deepEqual(await listBooks(), [book]);
});

test("trims whitespace from book fields", async () => {
  const book = await addBook({
    title: "  Clean Code  ",
    author: "  Robert Martin  "
  });

  assert.equal(book.title, "Clean Code");
  assert.equal(book.author, "Robert Martin");
});

test("rejects empty titles and authors", async () => {
  await assert.rejects(
    addBook({ title: "   ", author: "Author" }),
    /Title cannot be empty/
  );

  await assert.rejects(
    addBook({ title: "Book", author: "" }),
    /Author cannot be empty/
  );

  assert.deepEqual(await listBooks(), []);
});

test("allows duplicate titles with unique IDs", async () => {
  const first = await addBook({
    title: "Clean Code",
    author: "Author One"
  });

  const second = await addBook({
    title: "Clean Code",
    author: "Author Two"
  });

  assert.notEqual(first.id, second.id);
  assert.equal((await listBooks()).length, 2);
});

test("searches titles and authors case-insensitively", async () => {
  const first = await addBook({
    title: "Clean Code",
    author: "Robert Martin"
  });

  await addBook({
    title: "Design Patterns",
    author: "Erich Gamma"
  });

  assert.deepEqual(
    await searchBooks("CLEAN"),
    [first]
  );

  assert.deepEqual(
    await searchBooks("robert"),
    [first]
  );

  assert.deepEqual(
    await searchBooks("nonexistent"),
    []
  );
});

test("rejects empty search queries", async () => {
  await assert.rejects(
    searchBooks("   "),
    /Query cannot be empty/
  );
});

test("edits a book while preserving unchanged fields", async () => {
  const original = await addBook({
    title: "Original Title",
    author: "Original Author"
  });

  const updated = await editBook(original.id, {
    title: "Updated Title"
  });

  assert.equal(updated.title, "Updated Title");
  assert.equal(updated.author, original.author);
  assert.equal(updated.id, original.id);
  assert.equal(updated.createdAt, original.createdAt);

  assert.deepEqual(await listBooks(), [updated]);
});

test("rejects invalid edits without modifying the book", async () => {
  const book = await addBook({
    title: "Clean Code",
    author: "Robert Martin"
  });

  await assert.rejects(
    editBook(book.id, {}),
    /Provide at least one field/
  );

  await assert.rejects(
    editBook(book.id, { title: "" }),
    /Title cannot be empty/
  );

  assert.deepEqual(await listBooks(), [book]);
});

test("rejects editing a nonexistent book", async () => {
  await assert.rejects(
    editBook("invalid-id", { title: "New Title" }),
    /Book not found/
  );
});

test("removes only the requested book", async () => {
  const first = await addBook({
    title: "First Book",
    author: "Author One"
  });

  const second = await addBook({
    title: "Second Book",
    author: "Author Two"
  });

  const removed = await removeBook(first.id);

  assert.deepEqual(removed, first);
  assert.deepEqual(await listBooks(), [second]);
});

test("rejects removing a nonexistent book", async () => {
  await assert.rejects(
    removeBook("invalid-id"),
    /Book not found/
  );
});