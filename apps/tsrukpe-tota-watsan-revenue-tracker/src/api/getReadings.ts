import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get all water readings',
  inputSchema: z.object({}),
  outputSchema: z.object({
    readings: z.array(z.object({
      id: z.string(),
      readingId: z.string().optional(),
      customerName: z.string().optional(),
      meterNumber: z.string().optional(),
      readingMonth: z.string().optional(),
      previousReading: z.number().optional(),
      currentReading: z.number().optional(),
      unitsConsumed: z.number().optional(),
      ratePerUnit: z.number().optional(),
      amountDue: z.number().optional(),
      billStatus: z.string().optional(),
      recordedBy: z.string().optional(),
      notes: z.string().optional(),
      amountPaid: z.number().optional(),
    })),
  }),
  execute: async () => {
    const { rows } = await zite.sql({
      query: `
        SELECT id, "readingId", "customerName", "meterNumber", "readingMonth",
               "previousReading", "currentReading", "unitsConsumed", "ratePerUnit",
               "amountDue", "billStatus", "recordedBy", "notes", "amountPaid"
        FROM "WaterReadings"
        ORDER BY created_at DESC
        LIMIT 2000
      `,
    });
    return {
      readings: rows.map((r: any) => ({
        id: String(r.id),
        readingId: r.readingId != null ? String(r.readingId) : undefined,
        customerName: r.customerName ?? undefined,
        meterNumber: r.meterNumber ?? undefined,
        readingMonth: r.readingMonth ? String(r.readingMonth) : undefined,
        previousReading: r.previousReading != null ? Number(r.previousReading) : undefined,
        currentReading: r.currentReading != null ? Number(r.currentReading) : undefined,
        unitsConsumed: r.unitsConsumed != null ? Number(r.unitsConsumed) : undefined,
        ratePerUnit: r.ratePerUnit != null ? Number(r.ratePerUnit) : undefined,
        amountDue: r.amountDue != null ? Number(r.amountDue) : undefined,
        billStatus: r.billStatus ?? undefined,
        recordedBy: r.recordedBy ?? undefined,
        notes: r.notes ?? undefined,
        amountPaid: r.amountPaid != null ? Number(r.amountPaid) : undefined,
      })),
    };
  },
});
