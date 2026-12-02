import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import {
  mkdtemp,
  rm,
  readFile,
  writeFile
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  readBooks,
  writeBooks
} from "../src/storage.js";

import { addBook } from "../src/books.js";

import type { Book } from "../src/types.js";

let testDirectory: string;
let dataFilePath: string;
let previousDataPath: string | undefined;

const sampleBook: Book = {
  id: "sample-id",
  title: "Clean Code",
  author: "Robert Martin",
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z"
};

beforeEach(async () => {
  previousDataPath = process.env.LIBRARY_DATA_PATH;

  testDirectory = await mkdtemp(
    join(tmpdir(), "library-storage-")
  );

  dataFilePath = join(testDirectory, "books.json");

  process.env.LIBRARY_DATA_PATH = dataFilePath;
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

test("returns empty array when file does not exist", async () => {
  assert.deepEqual(await readBooks(), []);
});

test("writes and reads books correctly", async () => {
  await writeBooks([sampleBook]);

  assert.deepEqual(
    await readBooks(),
    [sampleBook]
  );
});

test("persists timestamps using snake_case", async () => {
  await writeBooks([sampleBook]);

  const content = await readFile(dataFilePath, "utf8");

  assert.ok(content.includes('"created_at"'));
  assert.ok(content.includes('"updated_at"'));

  assert.ok(!content.includes('"createdAt"'));
  assert.ok(!content.includes('"updatedAt"'));
});

test("creates missing parent directories", async () => {
  process.env.LIBRARY_DATA_PATH = join(
    testDirectory,
    "nested",
    "data",
    "books.json"
  );

  await writeBooks([sampleBook]);

  assert.deepEqual(await readBooks(), [sampleBook]);
});

test("replaces existing data", async () => {
  await writeBooks([sampleBook]);

  await writeBooks([]);

  assert.deepEqual(await readBooks(), []);
});

test("rejects malformed JSON", async () => {
  await writeFile(dataFilePath, "{invalid json", "utf8");

  await assert.rejects(
    readBooks(),
    SyntaxError
  );
});

test("rejects invalid book schema", async () => {
  await writeFile(
    dataFilePath,
    JSON.stringify([{ title: 123 }]),
    "utf8"
  );

  await assert.rejects(
    readBooks(),
    /Invalid book data/
  );
});

test("rejects duplicate book IDs", async () => {
  await writeBooks([sampleBook, sampleBook]);

  await assert.rejects(
    readBooks(),
    /Duplicate book IDs/
  );
});

test("does not overwrite corrupted data during add", async () => {
  const corruptedContent = "{invalid json";

  await writeFile(
    dataFilePath,
    corruptedContent,
    "utf8"
  );

  await assert.rejects(
    addBook({
      title: "New Book",
      author: "New Author"
    }),
    SyntaxError
  );

  assert.equal(
    await readFile(dataFilePath, "utf8"),
    corruptedContent
  );
});