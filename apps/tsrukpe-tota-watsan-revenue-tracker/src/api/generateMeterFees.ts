import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { applyCreditToBills } from '../utils/credit';

const METER_FEE = 2;

export default createEndpoint({
  description: 'Generate GHC 2.00 monthly meter fee bills for Inactive customers for a given month',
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

    // Only Inactive customers owe the monthly meter fee (never standpipes).
    const { records: allCustomers } = await zite.customers.findAll({ limit: 2000 });
    const customers = allCustomers.filter(
      (c) => c.connectionType !== 'Standpipe' && c.status === 'Inactive',
    );

    if (customers.length === 0) {
      return { generated: 0, skipped: 0, skippedNames: [], generatedNames: [] };
    }

    let generated = 0;
    let skipped = 0;
    const skippedNames: string[] = [];
    const generatedNames: string[] = [];
    const toCreate: Parameters<typeof zite.waterReadings.bulkCreate>[0]['records'] = [];

    // Check for existing bills this month for each inactive customer
    for (const cust of customers) {
      const name = cust.fullName ?? '';
      const { records: existing } = await zite.waterReadings.findAll({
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
      await zite.waterReadings.bulkCreate({ records: toCreate.slice(i, i + 100) });
    }

    // Settle new fees from any advance credit customers have
    const withCredit = customers.filter((c) => Number(c.creditBalance ?? 0) > 0 && generatedNames.includes(c.fullName ?? ''));
    for (const c of withCredit) await applyCreditToBills(c.fullName ?? '', { paymentDate: billingMonth });

    return { generated, skipped, skippedNames, generatedNames };
  },
});
