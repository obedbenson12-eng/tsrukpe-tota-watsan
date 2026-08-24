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
    totalCustomers: z.number(),
    activeCustomers: z.number(),
    disconnectedCustomers: z.number(),
    unpaidBills: z.number(),
    totalBilled: z.number(),
  }),
  execute: async () => {
    const now = new Date();
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

    const [paymentStats, customerStats, billStats] = await Promise.all([
      zite.sql({
        query: `
          SELECT
            COALESCE(SUM("amountPaid"), 0) AS "totalRevenue",
            COUNT(*) AS "totalPayments",
            COUNT(*) FILTER (WHERE "status" = 'Confirmed') AS "confirmedPayments",
            COUNT(*) FILTER (WHERE "status" != 'Confirmed' OR "status" IS NULL) AS "pendingPayments",
            COALESCE(SUM("amountPaid") FILTER (WHERE "paymentDate" >= $1::date), 0) AS "monthlyRevenue"
          FROM "Payments"
        `,
        params: [monthStart],
      }),
      zite.sql({
        query: `
          SELECT
            COUNT(*) AS "totalCustomers",
            COUNT(*) FILTER (WHERE "status" = 'Active') AS "activeCustomers",
            COUNT(*) FILTER (WHERE "status" = 'Disconnected') AS "disconnectedCustomers"
          FROM "Customers"
        `,
      }),
      zite.sql({
        query: `
          SELECT
            COUNT(*) FILTER (WHERE "billStatus" = 'Unpaid' OR "billStatus" = 'Partial') AS "unpaidBills",
            COALESCE(SUM("amountDue"), 0) AS "totalBilled"
          FROM "WaterReadings"
        `,
      }),
    ]);

    const p = paymentStats.rows[0] ?? {};
    const c = customerStats.rows[0] ?? {};
    const b = billStats.rows[0] ?? {};

    return {
      totalRevenue: Number(p.totalRevenue ?? 0),
      totalPayments: Number(p.totalPayments ?? 0),
      confirmedPayments: Number(p.confirmedPayments ?? 0),
      pendingPayments: Number(p.pendingPayments ?? 0),
      monthlyRevenue: Number(p.monthlyRevenue ?? 0),
      totalCustomers: Number(c.totalCustomers ?? 0),
      activeCustomers: Number(c.activeCustomers ?? 0),
      disconnectedCustomers: Number(c.disconnectedCustomers ?? 0),
      unpaidBills: Number(b.unpaidBills ?? 0),
      totalBilled: Number(b.totalBilled ?? 0),
    };
  },
});
