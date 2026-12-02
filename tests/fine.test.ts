import { test } from "node:test";
import assert from "node:assert/strict";

import { calculateFine } from "../src/fine.js";

test("calculates fine using exact decimal arithmetic", () => {
  assert.deepEqual(
    calculateFine(3, "0.10", "INR"),
    {
      amount: "0.30",
      currency: "INR"
    }
  );
});

test("demonstrates floating-point arithmetic errors", () => {
  assert.notEqual(3 * 0.1, 0.3);
  assert.notEqual(100 * 0.29, 29);

  assert.equal(
    calculateFine(3, "0.10", "INR").amount,
    "0.30"
  );

  assert.equal(
    calculateFine(100, "0.29", "INR").amount,
    "29.00"
  );
});

test("calculates a normal fine", () => {
  assert.equal(
    calculateFine(7, "2.55", "INR").amount,
    "17.85"
  );
});

test("rounds only after the final calculation", () => {
  assert.equal(
    calculateFine(10, "0.125", "INR").amount,
    "1.25"
  );
});

test("uses half-up rounding", () => {
  assert.equal(
    calculateFine(1, "0.125", "INR").amount,
    "0.13"
  );
});

test("handles zero days late", () => {
  assert.equal(
    calculateFine(0, "2.50", "INR").amount,
    "0.00"
  );
});

test("handles zero fine rate", () => {
  assert.equal(
    calculateFine(10, "0", "INR").amount,
    "0.00"
  );
});

test("supports currency-specific decimal places", () => {
  assert.deepEqual(
    calculateFine(3, "0.50", "JPY"),
    {
      amount: "2",
      currency: "JPY"
    }
  );

  assert.deepEqual(
    calculateFine(3, "0.125", "KWD"),
    {
      amount: "0.375",
      currency: "KWD"
    }
  );
});

test("preserves precision for large monetary amounts", () => {
  assert.equal(
    calculateFine(2, "99999999999999999999.99", "INR").amount,
    "199999999999999999999.98"
  );
});

test("rejects invalid days late", () => {
  for (const days of [-1, 1.5, NaN, Infinity, 1e20]) {
    assert.throws(
      () => calculateFine(days, "0.10", "INR"),
      /Days late/
    );
  }
});

test("rejects invalid fine rates", () => {
  for (const rate of ["-1", "abc", "", "NaN", "1e5"]) {
    assert.throws(
      () => calculateFine(3, rate, "INR"),
      /Fine per day/
    );
  }
});

test("rejects unsupported currencies", () => {
  assert.throws(
    () => calculateFine(3, "0.10", "ABC"),
    /Unsupported currency/
  );
});