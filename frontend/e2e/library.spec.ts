import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function seedPassword(key: string) {
  const line = readFileSync(resolve(__dirname, "../../backend/.env"), "utf8")
    .split(/\r?\n/)
    .find((value) => value.startsWith(`${key}=`));
  if (!line) throw new Error(`${key} missing`);
  return line
    .slice(key.length + 1)
    .trim()
    .replace(/^['"]|['"]$/g, "");
}

test("sign in, add by ISBN, lend, and return late with a fine", async ({
  page,
}) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("admin@library.local");
  await page.getByLabel("Password").fill(seedPassword("SEED_ADMIN_PASSWORD"));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/books$/);
  await page.getByRole("link", { name: "Add book" }).click();
  await page.getByLabel("ISBN").fill("9780132350884");
  await page.getByRole("button", { name: "Look up ISBN" }).click();
  await expect(page.getByLabel("Title")).toHaveValue("Clean Code");
  await page.getByLabel("Category").fill("Programming");
  await page.getByRole("button", { name: "Create book" }).click();
  await expect(page).toHaveURL(/\/books\/[0-9a-f-]{36}$/);
  await page.getByLabel("New copies").fill("2");
  await page.getByRole("button", { name: "Add copies" }).click();
  await expect(page.getByText("3", { exact: true })).toHaveCount(2);
  await page.getByRole("link", { name: "Back to books" }).click();
  await page.getByRole("link", { name: "Add book" }).click();
  await page.getByLabel("ISBN").fill("9780132350884");
  await page.getByLabel("Category").fill("Programming");
  await page.getByRole("button", { name: "Create book" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "already exists" })).toBeVisible();
  await page.getByRole("link", { name: "Open existing book" }).click();
  await expect(page).toHaveURL(/\/books\/[0-9a-f-]{36}$/);
  await page.getByRole("link", { name: "Loans" }).click();
  await page.getByLabel("Member").selectOption({ label: "Sample Member 1" });
  await page.getByLabel("Book").selectOption({ label: "Clean Code" });
  await page.getByRole("button", { name: "Lend a book" }).click();
  const row = page
    .locator("[data-loan-id]")
    .filter({ hasText: "Clean Code" })
    .first();
  await expect(row).toContainText("Borrowed");
  await expect(row).toContainText("Sample Member 1");
  const loanId = await row.getAttribute("data-loan-id");
  const database = process.env.E2E_DB_NAME;
  if (
    !loanId ||
    !/^[0-9a-f-]{36}$/.test(loanId) ||
    !database ||
    !/^library_ui_e2e_\d+$/.test(database)
  )
    throw new Error("Unsafe E2E fixture ID");
  execFileSync("docker", [
    "exec",
    "library-postgres",
    "psql",
    "-U",
    "library",
    "-d",
    database,
    "-c",
    `UPDATE loans SET borrowed_at = now() - interval '20 days', due_at = now() - interval '1 hour' WHERE id = '${loanId}'`,
  ]);
  await row.getByRole("button", { name: "Return" }).click();
  await expect(row).toContainText("Returned");
  await expect(row).toContainText("₹2.50");
  await page.getByLabel("Member").selectOption({ label: "Sample Member 1" });
  await page.getByLabel("Book").selectOption({ label: "Clean Code" });
  await page.getByRole("button", { name: "Lend a book" }).click();
  const lostRow = page.locator("[data-loan-id]").filter({ hasText: "Clean Code" }).first();
  await lostRow.getByRole("button", { name: "Mark lost" }).click();
  await page.getByRole("link", { name: "Books", exact: true }).click();
  await page.getByRole("link", { name: "Clean Code" }).click();
  await expect(page.locator("dl")).toContainText("Lost1");
  await page.getByLabel("New copies").fill("1");
  await page.getByRole("button", { name: "Add copies" }).click();
  await expect(page.locator("dl")).toContainText("Available3");
  await expect(page.locator("dl")).toContainText("Lost1");
  await page.getByRole("link", { name: "Activity log" }).click();
  await expect(page.getByRole("heading", { name: "Activity log" })).toBeVisible();
  await expect(page.getByText("books.add_copies").first()).toBeVisible();
});

test("member UI hides staff actions and API denies them", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("member1@library.local");
  await page.getByLabel("Password").fill(seedPassword("SEED_MEMBER_PASSWORD"));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/books$/);
  await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Members" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Activity log" })).toHaveCount(0);
  await page.getByRole("link", { name: "Borrowing history" }).click();
  await expect(page.getByRole("heading", { name: "Borrowing history" })).toBeVisible();
  await expect(page.locator("[data-loan-id]").filter({ hasText: "Clean Code" }).filter({ hasText: "Returned" })).toHaveCount(1);
  await expect(page.locator("[data-loan-id]").filter({ hasText: "Clean Code" }).filter({ hasText: "Lost" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Lend a book" })).toHaveCount(
    0,
  );
  expect((await page.request.get("/api/settings")).status()).toBe(403);
  expect((await page.request.get("/api/audit-logs")).status()).toBe(403);
  expect(
    (
      await page.request.post("/api/loans", {
        data: {
          member_id: "00000000-0000-4000-8000-000000000001",
          book_id: "00000000-0000-4000-8000-000000000001",
        },
      })
    ).status(),
  ).toBe(403);
});

test("books screen fits the required widths", async ({ page }, testInfo) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("admin@library.local");
  await page.getByLabel("Password").fill(seedPassword("SEED_ADMIN_PASSWORD"));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Books" })).toBeVisible();
  await expect(page.getByText("Loading…")).toHaveCount(0);
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, `horizontal overflow at ${width}px`).toBe(false);
    await page.screenshot({ path: testInfo.outputPath(`books-${width}.png`), fullPage: true });
  }
});
