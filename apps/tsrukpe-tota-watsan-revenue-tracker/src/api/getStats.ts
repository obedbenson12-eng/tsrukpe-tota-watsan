import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get revenue statistics',
  inputSchema: z.object({}),
  outputSchema: z.object({
    totalRevenue: z.number(),
    totalPayments: z.number(),
    confirmedPayments: z.number(),
    pendingPayments: z.number(),
    monthlyRevenue: z.number(),
  }),
  execute: async () => {
    const now = new Date();
    const thisMonth = now.getMonth();
    const thisYear = now.getFullYear();

    // Fetch in batches to avoid timeout
    let offset = 0;
    const batchSize = 200;
    let totalRevenue = 0;
    let confirmedPayments = 0;
    let pendingPayments = 0;
    let monthlyRevenue = 0;
    let totalPayments = 0;

    while (true) {
      const result = await zite.payments.findAll({ limit: batchSize, offset });
      const records = result.records;
      if (records.length === 0) break;

      for (const r of records) {
        const amount = r.amountPaid ?? 0;
        totalRevenue += amount;
        totalPayments++;
        if (r.status === 'Confirmed') confirmedPayments++;
        else pendingPayments++;

        if (r.paymentDate) {
          const d = new Date(r.paymentDate);
          if (d.getMonth() === thisMonth && d.getFullYear() === thisYear) {
            monthlyRevenue += amount;
          }
        }
      }

      if (records.length < batchSize) break;
      offset += batchSize;
    }

    return { totalRevenue, totalPayments, confirmedPayments, pendingPayments, monthlyRevenue };
  },
});
