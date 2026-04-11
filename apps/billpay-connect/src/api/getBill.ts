import { z } from 'zod';
import { createEndpoint, WaterReadings, Customers, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Get a single water reading/bill by ID',
  inputSchema: z.object({ billId: z.string() }),
  outputSchema: z.object({
    bill: z.object({
      id: z.string(),
      readingId: z.any().optional(),
      customerName: z.string().optional(),
      meterNumber: z.string().optional(),
      readingMonth: z.string().optional().nullable(),
      previousReading: z.number().optional().nullable(),
      currentReading: z.number().optional().nullable(),
      unitsConsumed: z.number().optional().nullable(),
      ratePerUnit: z.number().optional().nullable(),
      amountDue: z.number().optional().nullable(),
      billStatus: z.string().optional(),
      amountPaid: z.number().optional().nullable(),
    }).nullable(),
    customer: z.object({
      id: z.string(),
      fullName: z.string().optional(),
      meterNumber: z.string().optional(),
      location: z.string().optional(),
      phoneNumber: z.string().optional(),
      connectionType: z.string().optional(),
      status: z.string().optional(),
    }).nullable(),
  }),
  execute: async ({ input }) => {
    const reading = await WaterReadings.findOne({ id: input.billId });
    if (!reading) return { bill: null, customer: null };

    let customer: { id: string; fullName?: string; meterNumber?: string; location?: string; phoneNumber?: string; connectionType?: string; status?: string } | null = null;
    if (reading.meterNumber) {
      const result = await Customers.findAll({
        filters: { meterNumber: reading.meterNumber },
        limit: 1,
      });
      const c = result.records[0];
      if (c) {
        customer = {
          id: c.id,
          fullName: c.fullName,
          meterNumber: c.meterNumber,
          location: c.location,
          phoneNumber: c.phoneNumber,
          connectionType: c.connectionType,
          status: c.status,
        };
      }
    }

    return {
      bill: {
        id: reading.id,
        readingId: reading.readingId,
        customerName: reading.customerName,
        meterNumber: reading.meterNumber,
        readingMonth: reading.readingMonth,
        previousReading: reading.previousReading,
        currentReading: reading.currentReading,
        unitsConsumed: reading.unitsConsumed,
        ratePerUnit: reading.ratePerUnit,
        amountDue: reading.amountDue,
        billStatus: reading.billStatus,
        amountPaid: reading.amountPaid,
      },
      customer,
    };
  },
});
