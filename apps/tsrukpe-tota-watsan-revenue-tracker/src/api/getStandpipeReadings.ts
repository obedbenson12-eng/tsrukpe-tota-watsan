import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Lists bills for standpipes with commission details',
  inputSchema: z.object({}),
  outputSchema: z.object({
    readings: z.array(z.object({
      id: z.string(),
      customerName: z.string(),
      meterNumber: z.string(),
      readingMonth: z.string(),
      previousReading: z.number(),
      currentReading: z.number(),
      unitsConsumed: z.number(),
      grossAmount: z.number(),
      sellerCommission: z.number(),
      amountDue: z.number(),
      amountPaid: z.number(),
      billStatus: z.string(),
      recordedBy: z.string(),
    })),
  }),
  execute: async () => {
    const { rows } = await zite.sql({
      query: `
        SELECT r.id, r."customerName", r."meterNumber", r."readingMonth", r."previousReading",
               r."currentReading", r."unitsConsumed", r."grossAmount", r."sellerCommission",
               r."amountDue", r."amountPaid", r."billStatus", r."recordedBy"
        FROM "WaterReadings" r
        WHERE r."customerName" IN (SELECT "fullName" FROM "Customers" WHERE "connectionType" = 'Standpipe')
        ORDER BY r."readingMonth" DESC NULLS LAST, r.created_at DESC
        LIMIT 1000
      `,
    });
    return {
      readings: rows.map((r: any) => ({
        id: String(r.id),
        customerName: r.customerName ?? '',
        meterNumber: r.meterNumber ?? '',
        readingMonth: r.readingMonth ? String(r.readingMonth).slice(0, 10) : '',
        previousReading: Number(r.previousReading ?? 0),
        currentReading: Number(r.currentReading ?? 0),
        unitsConsumed: Number(r.unitsConsumed ?? 0),
        grossAmount: Number(r.grossAmount ?? 0),
        sellerCommission: Number(r.sellerCommission ?? 0),
        amountDue: Number(r.amountDue ?? 0),
        amountPaid: Number(r.amountPaid ?? 0),
        billStatus: r.billStatus ?? 'Unpaid',
        recordedBy: r.recordedBy ?? '',
      })),
    };
  },
});
