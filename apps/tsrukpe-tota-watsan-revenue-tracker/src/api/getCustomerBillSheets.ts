import { z } from 'zod';
import { createEndpoint, WaterReadings, Customers } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get all bill sheets (readings) for a customer by name, with customer details',
  inputSchema: z.object({ customerName: z.string() }),
  outputSchema: z.object({
    found: z.boolean(),
    customer: z.object({
      fullName: z.string().optional(),
      meterNumber: z.string().optional(),
      location: z.string().optional(),
      phoneNumber: z.string().optional(),
      status: z.string().optional(),
    }).optional(),
    bills: z.array(z.object({
      id: z.string(),
      readingId: z.string().optional(),
      readingMonth: z.string().optional(),
      previousReading: z.number().optional(),
      currentReading: z.number().optional(),
      unitsConsumed: z.number().optional(),
      amountDue: z.number().optional(),
      amountPaid: z.number().optional(),
      billStatus: z.string().optional(),
      recordedBy: z.string().optional(),
      notes: z.string().optional(),
    })),
  }),
  execute: async ({ input }) => {
    const [custResult, readingsResult] = await Promise.all([
      Customers.findOne({ filters: { fullName: input.customerName } }),
      WaterReadings.findAll({
        filters: { customerName: input.customerName },
        limit: 200,
      }),
    ]);

    if (!custResult && readingsResult.records.length === 0) {
      return { found: false, bills: [] };
    }

    // Sort newest first
    const bills = readingsResult.records
      .sort((a, b) => {
        if (!a.readingMonth) return 1;
        if (!b.readingMonth) return -1;
        return b.readingMonth.localeCompare(a.readingMonth);
      })
      .map((r) => ({
        id: r.id,
        readingId: typeof r.readingId === 'string' ? r.readingId : String(r.readingId ?? ''),
        readingMonth: r.readingMonth,
        previousReading: r.previousReading,
        currentReading: r.currentReading,
        unitsConsumed: r.unitsConsumed,
        amountDue: r.amountDue,
        amountPaid: r.amountPaid,
        billStatus: r.billStatus,
        recordedBy: r.recordedBy,
        notes: r.notes,
      }));

    return {
      found: true,
      customer: custResult
        ? {
            fullName: custResult.fullName,
            meterNumber: custResult.meterNumber,
            location: custResult.location,
            phoneNumber: custResult.phoneNumber,
            status: custResult.status,
          }
        : undefined,
      bills,
    };
  },
});
