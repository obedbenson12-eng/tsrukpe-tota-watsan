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
    const result = await zite.waterReadings.findAll({ limit: 500 });
    return {
      readings: result.records.map((r) => ({
        id: r.id,
        readingId: typeof r.readingId === 'string' ? r.readingId : String(r.readingId ?? ''),
        customerName: r.customerName,
        meterNumber: r.meterNumber,
        readingMonth: r.readingMonth,
        previousReading: r.previousReading,
        currentReading: r.currentReading,
        unitsConsumed: r.unitsConsumed,
        ratePerUnit: r.ratePerUnit,
        amountDue: r.amountDue,
        billStatus: r.billStatus,
        recordedBy: r.recordedBy,
        notes: r.notes,
        amountPaid: r.amountPaid,
      })),
    };
  },
});
