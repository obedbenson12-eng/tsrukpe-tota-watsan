import { z } from 'zod';
import { createEndpoint, WaterReadings } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get the latest outstanding bill for a customer',
  inputSchema: z.object({ customerName: z.string() }),
  outputSchema: z.object({
    hasBill: z.boolean(),
    amountDue: z.number().optional(),
    amountPaid: z.number().optional(),
    balance: z.number().optional(),
    billStatus: z.string().optional(),
    readingMonth: z.string().optional(),
  }),
  execute: async ({ input }) => {
    // Find all unpaid/partial bills for this customer
    const result = await WaterReadings.findAll({
      filters: { customerName: input.customerName },
      limit: 100,
    });

    // Filter for unpaid or partial
    const outstanding = result.records.filter(
      (r) => r.billStatus === 'Unpaid' || r.billStatus === 'Partial'
    );

    if (outstanding.length === 0) {
      return { hasBill: false };
    }

    // Sort by readingMonth descending, pick the latest
    outstanding.sort((a, b) => {
      if (!a.readingMonth) return 1;
      if (!b.readingMonth) return -1;
      return b.readingMonth.localeCompare(a.readingMonth);
    });

    const latest = outstanding[0];
    const amountDue = latest.amountDue ?? 0;
    const amountPaid = latest.amountPaid ?? 0;
    const balance = Math.max(0, amountDue - amountPaid);

    return {
      hasBill: true,
      amountDue,
      amountPaid,
      balance,
      billStatus: latest.billStatus,
      readingMonth: latest.readingMonth,
    };
  },
});
