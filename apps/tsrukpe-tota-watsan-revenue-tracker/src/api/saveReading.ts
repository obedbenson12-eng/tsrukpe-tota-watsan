import { z } from 'zod';
import { createEndpoint, WaterReadings } from 'zite-integrations-backend-sdk';

const RATE_PER_UNIT = 5;

export default createEndpoint({
  description: 'Save a water meter reading and calculate bill',
  inputSchema: z.object({
    id: z.string().optional(),
    customerName: z.string(),
    meterNumber: z.string().optional(),
    readingMonth: z.string(),
    previousReading: z.number(),
    currentReading: z.number(),
    recordedBy: z.string().optional(),
    notes: z.string().optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    id: z.string(),
    unitsConsumed: z.number(),
    amountDue: z.number(),
  }),
  execute: async ({ input }) => {
    const units = Math.max(0, input.currentReading - input.previousReading);
    const amount = units * RATE_PER_UNIT;
    const year = new Date().getFullYear();
    const seq = String(Date.now()).slice(-5);
    const readingRef = `WR-${year}-${seq}`;

    if (input.id) {
      await WaterReadings.update({
        id: input.id,
        record: {
          customerName: input.customerName,
          meterNumber: input.meterNumber,
          readingMonth: input.readingMonth,
          previousReading: input.previousReading,
          currentReading: input.currentReading,
          unitsConsumed: units,
          ratePerUnit: RATE_PER_UNIT,
          amountDue: amount,
          recordedBy: input.recordedBy,
          notes: input.notes,
        },
      });
      return { success: true, id: input.id, unitsConsumed: units, amountDue: amount };
    }

    const record = await WaterReadings.create({
      record: {
        readingId: readingRef,
        customerName: input.customerName,
        meterNumber: input.meterNumber,
        readingMonth: input.readingMonth,
        previousReading: input.previousReading,
        currentReading: input.currentReading,
        unitsConsumed: units,
        ratePerUnit: RATE_PER_UNIT,
        amountDue: amount,
        billStatus: 'Unpaid',
        recordedBy: input.recordedBy,
        notes: input.notes,
      },
    });
    return { success: true, id: record.id, unitsConsumed: units, amountDue: amount };
  },
});
