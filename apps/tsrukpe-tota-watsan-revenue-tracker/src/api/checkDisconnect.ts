import { z } from 'zod';
import { createEndpoint, Customers, WaterReadings } from 'zite-integrations-backend-sdk';

const DAYS_BEFORE_DISCONNECT = 30;

export default createEndpoint({
  description: 'Auto-disconnect Active customers whose oldest unpaid bill is 30 or more days overdue',
  inputSchema: z.object({
    customerName: z.string().optional(), // if provided, checks only this one customer
  }),
  outputSchema: z.object({
    checked: z.number(),
    disconnected: z.number(),
    disconnectedNames: z.array(z.string()),
  }),
  execute: async ({ input }) => {
    // Fetch customers to check
    let customersToCheck;
    if (input.customerName) {
      const c = await Customers.findOne({ filters: { fullName: input.customerName } });
      customersToCheck = c ? [c] : [];
    } else {
      const result = await Customers.findAll({ filters: { status: 'Active' }, limit: 500 });
      customersToCheck = result.records;
    }

    const now = new Date();
    const disconnectedNames: string[] = [];

    for (const customer of customersToCheck) {
      if (customer.status !== 'Active') continue;
      if (!customer.fullName) continue;

      const { records } = await WaterReadings.findAll({
        filters: { customerName: customer.fullName },
        limit: 100,
      });

      const openBills = records.filter(
        (r) => r.billStatus === 'Unpaid' || r.billStatus === 'Partial'
      );
      if (openBills.length === 0) continue;

      // Sort ascending — oldest first
      openBills.sort((a, b) => (a.readingMonth ?? '').localeCompare(b.readingMonth ?? ''));
      const oldest = openBills[0];
      if (!oldest.readingMonth) continue;

      const billDate = new Date(
        oldest.readingMonth.includes('T') ? oldest.readingMonth : oldest.readingMonth + 'T00:00:00'
      );
      if (isNaN(billDate.getTime())) continue;

      const daysDiff = (now.getTime() - billDate.getTime()) / (1000 * 60 * 60 * 24);

      if (daysDiff >= DAYS_BEFORE_DISCONNECT) {
        await Customers.update({ id: customer.id, record: { status: 'Disconnected' } });
        disconnectedNames.push(customer.fullName);
      }
    }

    return {
      checked: customersToCheck.length,
      disconnected: disconnectedNames.length,
      disconnectedNames,
    };
  },
});
