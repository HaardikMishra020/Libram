import { Prisma } from '@prisma/client';
import { checkTransition, closingFine } from './loans';

describe('loan rules', () => {
  const rate = new Prisma.Decimal('2.50');
  it('charges no fine before the due date', () => {
    expect(
      closingFine(
        new Date('2026-01-10'),
        rate,
        new Date('2026-01-09'),
      ).toString(),
    ).toBe('0');
  });
  it('charges one full day for a partial overdue day', () => {
    expect(
      closingFine(
        new Date('2026-01-10'),
        rate,
        new Date('2026-01-10T01:00:00Z'),
      ).toString(),
    ).toBe('2.5');
  });
  it('allows closing a borrowed loan', () => {
    expect(() => checkTransition('BORROWED')).not.toThrow();
  });
  it('rejects a second transition', () => {
    expect(() => checkTransition('RETURNED')).toThrow('Loan is already closed');
  });
});
