import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Add an old/existing debt as an unpaid water reading record',
  inputSchema: z.object({
    customerName: z.string(),
    meterNumber: z.string().optional(),
    debtMonth: z.string(), // YYYY-MM-DD
    amountDue: z.number(),
    notes: z.string().optional(),
    recordedBy: z.string().optional(),
  }),
  outputSchema: z.object({
    id: z.string(),
    success: z.boolean(),
  }),
  execute: async ({ input }) => {
    const record = await zite.waterReadings.create({
      record: {
        customerName: input.customerName,
        meterNumber: input.meterNumber ?? '',
        readingMonth: input.debtMonth,
        previousReading: 0,
        currentReading: 0,
        unitsConsumed: 0,
        ratePerUnit: 0,
        amountDue: input.amountDue,
        amountPaid: 0,
        billStatus: 'Unpaid',
        notes: input.notes ?? 'Old debt from manual records',
        recordedBy: input.recordedBy ?? '',
      },
    });
    return { id: record.id, success: true };
  },
});
