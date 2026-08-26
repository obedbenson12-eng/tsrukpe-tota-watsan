import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';

export default createEndpoint({
  description: 'Accounting report for a selected month showing billed, collected, and outstanding',
  inputSchema: z.object({
    month: z.string(), // YYYY-MM
  }),
  outputSchema: z.object({
    month: z.string(),
    billCount: z.number(),
    totalBilled: z.number(),
    totalCollected: z.number(),
    outstanding: z.number(),
    collectionRate: z.number(),
    availableMonths: z.array(z.string()),
  }),
  execute: async ({ input }) => {
    // Get available months
    const { rows: monthRows } = await zite.sql({
      query: `
        SELECT DISTINCT to_char("readingMonth", 'YYYY-MM') AS month
        FROM "WaterReadings"
        WHERE "readingMonth" IS NOT NULL
        ORDER BY 1 DESC
      `,
    });
    const availableMonths = monthRows.map(r => String(r.month ?? ''));

    // Get data for selected month
    const { rows } = await zite.sql({
      query: `
        SELECT
          COUNT(*) AS "billCount",
          COALESCE(SUM("amountDue"), 0) AS "totalBilled",
          COALESCE(SUM("amountPaid"), 0) AS "totalCollected"
        FROM "WaterReadings"
        WHERE "readingMonth" IS NOT NULL
          AND to_char("readingMonth", 'YYYY-MM') = $1
      `,
      params: [input.month],
    });

    const r = rows[0] || {};
    const totalBilled = Number(r.totalBilled ?? 0);
    const totalCollected = Number(r.totalCollected ?? 0);
    const outstanding = Math.max(0, totalBilled - totalCollected);

    return {
      month: input.month,
      billCount: Number(r.billCount ?? 0),
      totalBilled,
      totalCollected,
      outstanding,
      collectionRate: totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 1000) / 10 : 0,
      availableMonths,
    };
  },
});
