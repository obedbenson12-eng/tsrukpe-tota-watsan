import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';

export default createEndpoint({
  description: 'Monthly accounting report showing billed, collected, and outstanding per month',
  inputSchema: z.object({}),
  outputSchema: z.object({
    months: z.array(z.object({
      month: z.string(),
      billCount: z.number(),
      totalBilled: z.number(),
      totalCollected: z.number(),
      outstanding: z.number(),
      collectionRate: z.number(),
    })),
    grandTotal: z.object({
      billCount: z.number(),
      totalBilled: z.number(),
      totalCollected: z.number(),
      outstanding: z.number(),
      collectionRate: z.number(),
    }),
  }),
  execute: async () => {
    const { rows } = await zite.sql({
      query: `
        SELECT
          to_char("readingMonth", 'YYYY-MM') AS month,
          COUNT(*) AS "billCount",
          COALESCE(SUM("amountDue"), 0) AS "totalBilled",
          COALESCE(SUM("amountPaid"), 0) AS "totalCollected"
        FROM "WaterReadings"
        WHERE "readingMonth" IS NOT NULL
        GROUP BY 1
        ORDER BY 1 DESC
      `,
    });

    const months = rows.map(r => {
      const totalBilled = Number(r.totalBilled ?? 0);
      const totalCollected = Number(r.totalCollected ?? 0);
      const outstanding = Math.max(0, totalBilled - totalCollected);
      return {
        month: String(r.month ?? ''),
        billCount: Number(r.billCount ?? 0),
        totalBilled,
        totalCollected,
        outstanding,
        collectionRate: totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 1000) / 10 : 0,
      };
    });

    const grandTotal = months.reduce(
      (acc, m) => ({
        billCount: acc.billCount + m.billCount,
        totalBilled: acc.totalBilled + m.totalBilled,
        totalCollected: acc.totalCollected + m.totalCollected,
        outstanding: acc.outstanding + m.outstanding,
        collectionRate: 0,
      }),
      { billCount: 0, totalBilled: 0, totalCollected: 0, outstanding: 0, collectionRate: 0 }
    );
    grandTotal.collectionRate = grandTotal.totalBilled > 0
      ? Math.round((grandTotal.totalCollected / grandTotal.totalBilled) * 1000) / 10
      : 0;

    return { months, grandTotal };
  },
});
