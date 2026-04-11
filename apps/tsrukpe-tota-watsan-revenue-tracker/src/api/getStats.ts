import { z } from 'zod';
import { createEndpoint, Payments } from 'zite-integrations-backend-sdk';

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
    const result = await Payments.findAll({ limit: 2000 });
    const records = result.records;

    const now = new Date();
    const thisMonth = now.getMonth();
    const thisYear = now.getFullYear();

    let totalRevenue = 0;
    let confirmedPayments = 0;
    let pendingPayments = 0;
    let monthlyRevenue = 0;

    for (const r of records) {
      const amount = r.amountPaid ?? 0;
      totalRevenue += amount;
      if (r.status === 'Confirmed') confirmedPayments++;
      else pendingPayments++;

      if (r.paymentDate) {
        const d = new Date(r.paymentDate);
        if (d.getMonth() === thisMonth && d.getFullYear() === thisYear) {
          monthlyRevenue += amount;
        }
      }
    }

    return {
      totalRevenue,
      totalPayments: records.length,
      confirmedPayments,
      pendingPayments,
      monthlyRevenue,
    };
  },
});
