import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get total outstanding balance across all unpaid/partial bills for a customer',
  inputSchema: z.object({ customerName: z.string() }),
  outputSchema: z.object({
    hasBill: z.boolean(),
    amountDue: z.number().optional(),
    amountPaid: z.number().optional(),
    balance: z.number().optional(),
    billStatus: z.string().optional(),
    readingMonth: z.string().optional(),
    billCount: z.number().optional(),
    oldestMonth: z.string().optional(),
    meterFeeOnly: z.boolean().optional(),
  }),
  execute: async ({ input }) => {
    const result = await zite.waterReadings.findAll({
      filters: { customerName: input.customerName },
      limit: 100,
    });

    const outstanding = result.records.filter(
      (r) => r.billStatus === 'Unpaid' || r.billStatus === 'Partial'
    );

    if (outstanding.length === 0) {
      return { hasBill: false };
    }

    // Sort ascending (oldest first) to find oldestMonth
    outstanding.sort((a, b) => {
      if (!a.readingMonth) return 1;
      if (!b.readingMonth) return -1;
      return a.readingMonth.localeCompare(b.readingMonth);
    });

    const oldestMonth = outstanding[0].readingMonth;

    // Sum totals across all outstanding bills
    let totalAmountDue = 0;
    let totalAmountPaid = 0;
    for (const r of outstanding) {
      totalAmountDue += r.amountDue ?? 0;
      totalAmountPaid += r.amountPaid ?? 0;
    }
    const totalBalance = Math.max(0, totalAmountDue - totalAmountPaid);

    // Determine aggregate status
    let billStatus: string;
    if (totalAmountPaid === 0) {
      billStatus = 'Unpaid';
    } else if (totalBalance > 0) {
      billStatus = 'Partial';
    } else {
      billStatus = 'Paid';
    }

    // Check if ALL outstanding bills are meter-fee-only (no reconnection fee needed)
    const meterFeeOnly = outstanding.every(
      (r) => (r.notes && r.notes.toLowerCase().includes('meter fee'))
        || ((r.previousReading ?? 0) === 0 && (r.currentReading ?? 0) === 0 && (r.unitsConsumed ?? 0) === 0 && (r.amountDue ?? 0) <= 2)
    );

    return {
      hasBill: true,
      amountDue: totalAmountDue,
      amountPaid: totalAmountPaid,
      balance: totalBalance,
      billStatus,
      readingMonth: oldestMonth,
      billCount: outstanding.length,
      oldestMonth,
      meterFeeOnly,
    };
  },
});
