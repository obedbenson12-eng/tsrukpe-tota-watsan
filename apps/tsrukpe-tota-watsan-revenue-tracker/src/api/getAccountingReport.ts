import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';

export default createEndpoint({
  description: 'Accounting report for a date range showing billed, cash collected, credit applied, and outstanding per month',
  inputSchema: z.object({
    fromMonth: z.string(), // YYYY-MM
    toMonth: z.string(),   // YYYY-MM
  }),
  outputSchema: z.object({
    fromMonth: z.string(),
    toMonth: z.string(),
    months: z.array(z.object({
      month: z.string(),
      billCount: z.number(),
      totalBilled: z.number(),
      cashCollected: z.number(),
      creditApplied: z.number(),
      totalCollected: z.number(),
      outstanding: z.number(),
      collectionRate: z.number(),
    })),
    grandTotal: z.object({
      billCount: z.number(),
      totalBilled: z.number(),
      cashCollected: z.number(),
      creditApplied: z.number(),
      totalCollected: z.number(),
      outstanding: z.number(),
      collectionRate: z.number(),
    }),
    availableMonths: z.array(z.string()),
    incomeBreakdown: z.array(z.object({ type: z.string(), count: z.number(), total: z.number() })),
    incomeTotal: z.number(),
  }),
  execute: async ({ input }) => {
    const { rows: monthRows } = await zite.sql({
      query: `
        SELECT DISTINCT to_char("readingMonth", 'YYYY-MM') AS month
        FROM "WaterReadings"
        WHERE "readingMonth" IS NOT NULL
        ORDER BY 1 DESC
      `,
    });
    const availableMonths = monthRows.map(r => String(r.month ?? ''));

    // Billing totals from Water Readings
    const { rows: billingRows } = await zite.sql({
      query: `
        SELECT
          to_char("readingMonth", 'YYYY-MM') AS month,
          COUNT(*) AS "billCount",
          COALESCE(SUM("amountDue"), 0) AS "totalBilled",
          COALESCE(SUM("amountPaid"), 0) AS "totalCollected"
        FROM "WaterReadings"
        WHERE "readingMonth" IS NOT NULL
          AND to_char("readingMonth", 'YYYY-MM') >= $1
          AND to_char("readingMonth", 'YYYY-MM') <= $2
        GROUP BY 1
        ORDER BY 1 ASC
      `,
      params: [input.fromMonth, input.toMonth],
    });

    // Credit applied from Payments table — grouped by payment month
    const { rows: creditRows } = await zite.sql({
      query: `
        SELECT
          to_char("paymentDate", 'YYYY-MM') AS month,
          COALESCE(SUM("amountPaid"), 0) AS "creditTotal"
        FROM "Payments"
        WHERE "paymentType" = 'Credit Applied'
          AND "paymentDate" IS NOT NULL
          AND to_char("paymentDate", 'YYYY-MM') >= $1
          AND to_char("paymentDate", 'YYYY-MM') <= $2
        GROUP BY 1
        ORDER BY 1 ASC
      `,
      params: [input.fromMonth, input.toMonth],
    });


    // Actual money received per payment month (matches the Monthly Water Bill row)
    const { rows: cashRows } = await zite.sql({
      query: `
        SELECT to_char("paymentDate", 'YYYY-MM') AS month, COALESCE(SUM("amountPaid"), 0) AS total
        FROM "Payments"
        WHERE "paymentDate" IS NOT NULL
          AND "paymentType" = 'Monthly Water Bill'
          AND COALESCE("status", 'Confirmed') = 'Confirmed'
          AND to_char("paymentDate", 'YYYY-MM') >= $1
          AND to_char("paymentDate", 'YYYY-MM') <= $2
        GROUP BY 1
      `,
      params: [input.fromMonth, input.toMonth],
    });
    const cashByMonth: Record<string, number> = {};
    for (const r of cashRows) cashByMonth[String(r.month ?? '')] = Number(r.total ?? 0);

    const creditByMonth: Record<string, number> = {};
    for (const r of creditRows) {
      creditByMonth[String(r.month ?? '')] = Number(r.creditTotal ?? 0);
    }

    const months = billingRows.map(r => {
      const month = String(r.month ?? '');
      const totalBilled = Number(r.totalBilled ?? 0);
      const totalCollected = Number(r.totalCollected ?? 0);
      const creditApplied = creditByMonth[month] ?? 0;
      const cashCollected = cashByMonth[month] ?? 0;
      const outstanding = Math.max(0, totalBilled - totalCollected);
      return {
        month,
        billCount: Number(r.billCount ?? 0),
        totalBilled,
        cashCollected,
        creditApplied,
        totalCollected,
        outstanding,
        collectionRate: totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 1000) / 10 : 0,
      };
    });

    const grandTotal = months.reduce(
      (acc, m) => ({
        billCount: acc.billCount + m.billCount,
        totalBilled: acc.totalBilled + m.totalBilled,
        cashCollected: acc.cashCollected + m.cashCollected,
        creditApplied: acc.creditApplied + m.creditApplied,
        totalCollected: acc.totalCollected + m.totalCollected,
        outstanding: acc.outstanding + m.outstanding,
        collectionRate: 0,
      }),
      { billCount: 0, totalBilled: 0, cashCollected: 0, creditApplied: 0, totalCollected: 0, outstanding: 0, collectionRate: 0 }
    );
    grandTotal.collectionRate = grandTotal.totalBilled > 0
      ? Math.round((grandTotal.totalCollected / grandTotal.totalBilled) * 1000) / 10
      : 0;

    // Every money received in the period, broken down by what it was for
    const { rows: incomeRows } = await zite.sql({
      query: `
        SELECT COALESCE(NULLIF("paymentType", ''), 'Other') AS type,
               COUNT(*) AS count, COALESCE(SUM("amountPaid"), 0) AS total
        FROM "Payments"
        WHERE "paymentDate" IS NOT NULL
          AND COALESCE("paymentType", '') NOT IN ('OTP', 'Credit Applied')
          AND COALESCE("status", 'Confirmed') = 'Confirmed'
          AND to_char("paymentDate", 'YYYY-MM') >= $1
          AND to_char("paymentDate", 'YYYY-MM') <= $2
        GROUP BY 1
        ORDER BY 3 DESC
      `,
      params: [input.fromMonth, input.toMonth],
    });
    const incomeBreakdown = incomeRows.map(r => ({ type: String(r.type), count: Number(r.count ?? 0), total: Number(r.total ?? 0) }));
    const incomeTotal = incomeBreakdown.reduce((a, b) => a + b.total, 0);

    grandTotal.cashCollected = incomeBreakdown.find(i => i.type === 'Monthly Water Bill')?.total ?? 0;

    return { incomeBreakdown, incomeTotal, fromMonth: input.fromMonth, toMonth: input.toMonth, months, grandTotal, availableMonths };
  },
});
