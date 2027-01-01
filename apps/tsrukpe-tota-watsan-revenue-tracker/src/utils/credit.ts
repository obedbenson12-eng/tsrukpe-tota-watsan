import { zite } from 'zitejs/db';

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Adds an advance (overpayment) to the customer's credit balance. */
export async function addCredit(customerName: string, amount: number): Promise<number | undefined> {
  if (amount <= 0) return undefined;
  const customer = await zite.customers.findOne({ filters: { fullName: customerName } });
  if (!customer) return undefined;
  const next = r2(Math.max(0, Number(customer.creditBalance ?? 0)) + amount);
  await zite.customers.update({ id: customer.id, record: { creditBalance: next } });
  return next;
}

/**
 * Uses the customer's advance credit to settle open bills, oldest month first.
 * The balance is reduced by exactly what is used, so running it again never
 * deducts the same credit twice. Each use is logged as a "Credit Applied"
 * payment (not counted as revenue).
 */
export async function applyCreditToBills(
  customerName: string,
  opts: { paymentDate?: string; collectedBy?: string } = {},
): Promise<{ applied: number; creditBalance: number; billBalance: number }> {
  const customer = await zite.customers.findOne({ filters: { fullName: customerName } });
  const credit = r2(Math.max(0, Number(customer?.creditBalance ?? 0)));

  const { records } = await zite.waterReadings.findAll({ filters: { customerName }, limit: 500 });
  const openBills = records
    .filter((b) => b.billStatus === 'Unpaid' || b.billStatus === 'Partial')
    .sort((a, b) => String(a.readingMonth ?? '').localeCompare(String(b.readingMonth ?? '')));
  const owedTotal = r2(openBills.reduce((s, b) => s + Math.max(0, Number(b.amountDue ?? 0) - Number(b.amountPaid ?? 0)), 0));

  if (!customer || credit <= 0 || openBills.length === 0) {
    return { applied: 0, creditBalance: credit, billBalance: owedTotal };
  }

  let remaining = credit;
  const months: string[] = [];
  for (const bill of openBills) {
    if (remaining <= 0) break;
    const due = Number(bill.amountDue ?? 0);
    const paid = Number(bill.amountPaid ?? 0);
    const owed = r2(Math.max(0, due - paid));
    if (owed <= 0) continue;
    const use = Math.min(remaining, owed);
    const newPaid = r2(paid + use);
    await zite.waterReadings.update({
      id: bill.id,
      record: { amountPaid: newPaid, billStatus: newPaid >= due - 0.001 ? 'Paid' : 'Partial' },
    });
    remaining = r2(remaining - use);
    months.push(String(bill.readingMonth ?? '').slice(0, 7));
  }

  const applied = r2(credit - remaining);
  await zite.customers.update({ id: customer.id, record: { creditBalance: remaining } });

  if (applied > 0) {
    const now = new Date();
    await zite.payments.create({
      record: {
        fullName: customerName,
        meterNumber: customer.meterNumber || undefined,
        phoneNumber: customer.phoneNumber || undefined,
        amountPaid: applied,
        paymentType: 'Credit Applied',
        paymentMethod: 'Credit Balance',
        paymentDate: opts.paymentDate ?? now.toISOString().slice(0, 10),
        receiptNumber: `CWSA-${now.getFullYear()}-${String(Date.now()).slice(-4)}-CR`,
        collectedBy: opts.collectedBy ?? 'System (auto)',
        status: 'Confirmed',
        notes: `Advance credit applied to bill(s) ${months.join(', ')}. Remaining credit: GHC ${remaining.toFixed(2)}`,
        paymentTimestamp: now.toISOString(),
      },
    });
  }

  return { applied, creditBalance: remaining, billBalance: r2(owedTotal - applied) };
}
