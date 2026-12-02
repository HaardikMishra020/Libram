import { Decimal } from "decimal.js";

import type { Currency, Money } from "./types.js";

const ExactDecimal = Decimal.clone({
  precision: 50,
  rounding: Decimal.ROUND_HALF_UP
});

const currencyScale: Record<Currency, number> = {
  INR: 2,
  USD: 2,
  EUR: 2,
  JPY: 0,
  KWD: 3
};

function isCurrency(value: string): value is Currency {
  return Object.hasOwn(currencyScale, value);
}

export function calculateFine(
  daysLate: number,
  finePerDay: string,
  currency: string
): Money {
  if (
    !Number.isSafeInteger(daysLate) ||
    daysLate < 0
  ) {
    throw new Error(
      "Days late must be a non-negative safe integer"
    );
  }

  if (!/^\d{1,20}(\.\d{1,12})?$/.test(finePerDay)) {
    throw new Error(
      "Fine per day must be a valid non-negative decimal"
    );
  }

  if (!isCurrency(currency)) {
    throw new Error(`Unsupported currency: ${currency}`);
  }

  const rate = new ExactDecimal(finePerDay);

  const fine = rate.times(daysLate);

  return {
    amount: fine.toFixed(currencyScale[currency]),
    currency
  };
}