import { expect, it } from "vitest";
import { formatMoney } from "./format";

it("formats the library fine in INR", () => {
  expect(formatMoney("2.50")).toContain("₹2.50");
});
