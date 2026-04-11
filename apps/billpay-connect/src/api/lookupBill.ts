import { z } from 'zod';
import { createEndpoint, Customers, WaterReadings } from 'zite-integrations-backend-sdk';

const readingSchema = z.object({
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
});

const customerSchema = z.object({
  id: z.string(),
  fullName: z.string().optional(),
  meterNumber: z.string().optional(),
  location: z.string().optional(),
  phoneNumber: z.string().optional(),
  connectionType: z.string().optional(),
  status: z.string().optional(),
});

export default createEndpoint({
  authenticated: true,
  description: 'Look up water readings/bills for a customer by meter number',
  inputSchema: z.object({ meterNumber: z.string() }),
  outputSchema: z.object({
    found: z.boolean(),
    customer: customerSchema.nullable(),
    bills: z.array(readingSchema),
  }),
  execute: async ({ input }) => {
    const result = await Customers.findAll({
      filters: { meterNumber: input.meterNumber.trim() },
      limit: 1,
    });

    const customer = result.records[0];
    if (!customer) {
      return { found: false, customer: null, bills: [] };
    }

    // Find water readings by meter number
    const readings = await WaterReadings.findAll({
      filters: { meterNumber: input.meterNumber.trim() },
      limit: 100,
    });

    return {
      found: true,
      customer: {
        id: customer.id,
        fullName: customer.fullName || 'Customer',
        meterNumber: customer.meterNumber,
        location: customer.location,
        phoneNumber: customer.phoneNumber,
        connectionType: customer.connectionType,
        status: customer.status,
      },
      bills: readings.records.map(r => ({
        id: r.id,
        readingId: r.readingId,
        customerName: r.customerName,
        meterNumber: r.meterNumber,
        readingMonth: r.readingMonth,
        previousReading: r.previousReading,
        currentReading: r.currentReading,
        unitsConsumed: r.unitsConsumed,
        ratePerUnit: r.ratePerUnit,
        amountDue: r.amountDue,
        billStatus: r.billStatus,
        amountPaid: r.amountPaid,
      })),
    };
  },
});
