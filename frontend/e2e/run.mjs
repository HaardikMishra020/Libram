import { execFileSync, execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const frontend = resolve(import.meta.dirname, "..");
const backend = resolve(frontend, "../backend");
const line = readFileSync(resolve(backend, ".env"), "utf8")
  .split(/\r?\n/)
  .find((value) => value.startsWith("DATABASE_URL="));
if (!line) throw new Error("backend/.env needs DATABASE_URL");
const name = `library_ui_e2e_${Date.now()}`;
const url = new URL(
  line
    .slice("DATABASE_URL=".length)
    .trim()
    .replace(/^['"]|['"]$/g, ""),
);
url.pathname = `/${name}`;
const env = {
  ...process.env,
  E2E_DB_NAME: name,
  E2E_DATABASE_URL: url.toString(),
  DATABASE_URL: url.toString(),
};
let created = false;
try {
  execFileSync("docker", [
    "exec",
    "library-postgres",
    "createdb",
    "-U",
    "library",
    name,
  ]);
  created = true;
  execSync("npx prisma migrate deploy", {
    cwd: backend,
    env,
    stdio: "inherit",
  });
  execSync("npx prisma db seed", { cwd: backend, env, stdio: "inherit" });
  execSync("npx playwright test", { cwd: frontend, env, stdio: "inherit" });
} catch (error) {
  process.exitCode = 1;
  console.error(error instanceof Error ? error.message : error);
} finally {
  if (created)
    execFileSync("docker", [
      "exec",
      "library-postgres",
      "dropdb",
      "--if-exists",
      "--force",
      "-U",
      "library",
      name,
    ]);
}
