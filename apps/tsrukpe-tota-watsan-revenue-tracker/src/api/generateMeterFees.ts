import { z } from 'zod';
import { createEndpoint, Customers, WaterReadings } from 'zite-integrations-backend-sdk';

const METER_FEE = 2;

export default createEndpoint({
  description: 'Generate GHC 2.00 meter fee bills for all Inactive customers for a given month',
  inputSchema: z.object({
    month: z.string().optional(), // YYYY-MM-DD format, defaults to current month
  }),
  outputSchema: z.object({
    generated: z.number(),
    skipped: z.number(),
    skippedNames: z.array(z.string()),
    generatedNames: z.array(z.string()),
  }),
  execute: async ({ input }) => {
    const now = new Date();
    const billingMonth = input.month || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

    // Find all Inactive customers
    const { records: customers } = await Customers.findAll({
      filters: { status: 'Inactive' },
      limit: 500,
    });

    if (customers.length === 0) {
      return { generated: 0, skipped: 0, skippedNames: [], generatedNames: [] };
    }

    let generated = 0;
    let skipped = 0;
    const skippedNames: string[] = [];
    const generatedNames: string[] = [];
    const toCreate: Parameters<typeof WaterReadings.bulkCreate>[0]['records'] = [];

    // Check for existing bills this month for each inactive customer
    for (const cust of customers) {
      const name = cust.fullName ?? '';
      const { records: existing } = await WaterReadings.findAll({
        filters: {
          customerName: name,
          readingMonth: billingMonth,
        },
        limit: 1,
      });

      if (existing.length > 0) {
        skipped++;
        skippedNames.push(name);
      } else {
        toCreate.push({
          customerName: name,
          meterNumber: cust.meterNumber,
          readingMonth: billingMonth,
          previousReading: 0,
          currentReading: 0,
          unitsConsumed: 0,
          ratePerUnit: 5,
          amountDue: METER_FEE,
          billStatus: 'Unpaid',
          notes: 'Monthly meter fee (Inactive customer)',
        });
        generatedNames.push(name);
        generated++;
      }
    }

    // Bulk create in batches of 100
    for (let i = 0; i < toCreate.length; i += 100) {
      await WaterReadings.bulkCreate({ records: toCreate.slice(i, i + 100) });
    }

    return { generated, skipped, skippedNames, generatedNames };
  },
});
