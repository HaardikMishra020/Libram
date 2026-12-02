import { parseArgs } from "node:util";

import {
  addBook,
  listBooks,
  searchBooks,
  editBook,
  removeBook
} from "./books.js";

import { calculateFine } from "./fine.js";

import type { Book, UpdateBookInput } from "./types.js";

function printHelp(): void {
  console.log(`
Library Desk CLI

Usage:
  npm run library -- <command> [options]

Commands:
  add     --title <title> --author <author>
  list
  search  --query <query>
  edit    --id <id> [--title <title>] [--author <author>]
  remove  --id <id>
  fine    --days <days> --rate <rate> --currency <currency>
  help

Examples:
  npm run library -- add --title "Clean Code" --author "Robert Martin"
  npm run library -- list
  npm run library -- search --query "clean"
  npm run library -- edit --id "BOOK_ID" --title "New Title"
  npm run library -- remove --id "BOOK_ID"
  npm run library -- fine --days 3 --rate 0.10 --currency INR

Supported currencies:
  INR, USD, EUR, JPY, KWD
`);
}

function requiredOption(
  value: string | undefined,
  name: string
): string {
  if (value === undefined || value.trim().length === 0) {
    throw new Error(`Missing required option: --${name}`);
  }

  return value.trim();
}

function printBooks(books: Book[]): void {
  if (books.length === 0) {
    console.log("No books found.");
    return;
  }

  console.table(
    books.map(book => ({
      id: book.id,
      title: book.title,
      author: book.author
    }))
  );

  console.log(`Total books: ${books.length}`);
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);

  switch (command) {
    case undefined:
    case "help":
    case "--help": {
      if (args.length > 0) {
        throw new Error("Help does not accept additional arguments");
      }

      printHelp();
      break;
    }

    case "add": {
      const { values } = parseArgs({
        args,
        options: {
          title: { type: "string" },
          author: { type: "string" }
        },
        strict: true,
        allowPositionals: false
      });

      const book = await addBook({
        title: requiredOption(values.title, "title"),
        author: requiredOption(values.author, "author")
      });

      console.log("Book added successfully.");
      printBooks([book]);

      break;
    }

    case "list": {
      parseArgs({
        args,
        options: {},
        strict: true,
        allowPositionals: false
      });

      const books = await listBooks();

      printBooks(books);

      break;
    }

    case "search": {
      const { values } = parseArgs({
        args,
        options: {
          query: { type: "string" }
        },
        strict: true,
        allowPositionals: false
      });

      const query = requiredOption(values.query, "query");

      const books = await searchBooks(query);

      printBooks(books);

      break;
    }

    case "edit": {
      const { values } = parseArgs({
        args,
        options: {
          id: { type: "string" },
          title: { type: "string" },
          author: { type: "string" }
        },
        strict: true,
        allowPositionals: false
      });

      const id = requiredOption(values.id, "id");

      const input: UpdateBookInput = {};

      if (values.title !== undefined) {
        input.title = values.title;
      }

      if (values.author !== undefined) {
        input.author = values.author;
      }

      const book = await editBook(id, input);

      console.log("Book updated successfully.");
      printBooks([book]);

      break;
    }

    case "remove": {
      const { values } = parseArgs({
        args,
        options: {
          id: { type: "string" }
        },
        strict: true,
        allowPositionals: false
      });

      const id = requiredOption(values.id, "id");

      const book = await removeBook(id);

      console.log("Book removed successfully.");
      printBooks([book]);

      break;
    }

    case "fine": {
      const { values } = parseArgs({
        args,
        options: {
          days: { type: "string" },
          rate: { type: "string" },
          currency: { type: "string" }
        },
        strict: true,
        allowPositionals: false
      });

      const days = requiredOption(values.days, "days");
      const rate = requiredOption(values.rate, "rate");
      const currency = requiredOption(
        values.currency,
        "currency"
      );

      if (!/^\d+$/.test(days)) {
        throw new Error(
          "Days late must be a non-negative integer"
        );
      }

      const fine = calculateFine(
        Number(days),
        rate,
        currency
      );

      console.log(`Fine: ${fine.amount} ${fine.currency}`);

      break;
    }

    default: {
      throw new Error(
        `Unknown command: ${command}. Run --help for usage.`
      );
    }
  }
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : String(error);

  console.error(`Error: ${message}`);

  process.exitCode = 1;
});