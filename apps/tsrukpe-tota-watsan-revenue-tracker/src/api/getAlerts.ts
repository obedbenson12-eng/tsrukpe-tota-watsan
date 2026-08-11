import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get staff alert data: disconnected customers, overdue warnings, and outstanding balance',
  inputSchema: z.object({}),
  outputSchema: z.object({
    disconnectedCount: z.number(),
    disconnectedCustomers: z.array(z.string()),
    disconnectedWithAmounts: z.array(z.object({
      name: z.string(),
      amountOwed: z.number(),
    })),
    overdueWarnings: z.array(z.object({
      customerName: z.string(),
      daysOverdue: z.number(),
      amountOwed: z.number(),
    })),
    totalOutstandingBalance: z.number(),
    unpaidBillsCount: z.number(),
  }),
  execute: async () => {
    // Fetch disconnected customers and all unpaid/partial readings in parallel
    const [disconnectedResult, readingsResult] = await Promise.all([
      zite.customers.findAll({ filters: { status: 'Disconnected' }, limit: 500 }),
      zite.waterReadings.findAll({ limit: 1000 }),
    ]);

    const disconnectedCustomers = disconnectedResult.records
      .map(c => c.fullName ?? 'Unknown')
      .filter(Boolean);
    const disconnectedCount = disconnectedCustomers.length;

    // Filter unpaid/partial readings
    const unpaidReadings = readingsResult.records.filter(
      r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial'
    );

    // Total outstanding balance
    const totalOutstandingBalance = unpaidReadings.reduce((sum, r) => {
      const due = r.amountDue ?? 0;
      const paid = r.amountPaid ?? 0;
      return sum + Math.max(0, due - paid);
    }, 0);

    const unpaidBillsCount = unpaidReadings.length;

    // Per-customer outstanding amounts for disconnected customers
    const disconnectedAmounts: Record<string, number> = {};
    for (const reading of unpaidReadings) {
      const name = reading.customerName;
      if (!name) continue;
      if (!disconnectedCustomers.includes(name)) continue;
      const owing = Math.max(0, (reading.amountDue ?? 0) - (reading.amountPaid ?? 0));
      disconnectedAmounts[name] = (disconnectedAmounts[name] ?? 0) + owing;
    }

    const disconnectedWithAmounts = disconnectedCustomers.map(name => ({
      name,
      amountOwed: disconnectedAmounts[name] ?? 0,
    }));

    // Find customers with oldest unpaid bill in 20–29 day range (approaching 30-day cutoff)
    const now = new Date();
    const customerOldestBill: Record<string, { date: Date; days: number; amountOwed: number }> = {};

    for (const r of unpaidReadings) {
      if (!r.readingMonth || !r.customerName) continue;
      const billDate = new Date(
        r.readingMonth.includes('T') ? r.readingMonth : r.readingMonth + 'T00:00:00'
      );
      if (isNaN(billDate.getTime())) continue;

      // Count days from the 28th of the billing month (disconnection countdown starts then)
      const disconnectStart = new Date(billDate.getFullYear(), billDate.getMonth(), 28);
      if (billDate.getDate() > 28) {
        disconnectStart.setMonth(disconnectStart.getMonth() + 1);
      }
      const days = (now.getTime() - disconnectStart.getTime()) / (1000 * 60 * 60 * 24);
      const amountOwed = Math.max(0, (r.amountDue ?? 0) - (r.amountPaid ?? 0));
      const existing = customerOldestBill[r.customerName];

      if (!existing || billDate < existing.date) {
        customerOldestBill[r.customerName] = { date: billDate, days, amountOwed };
      }
    }

    const overdueWarnings = Object.entries(customerOldestBill)
      .filter(([, info]) => info.days >= 20 && info.days < 30)
      .map(([name, info]) => ({
        customerName: name,
        daysOverdue: Math.floor(info.days),
        amountOwed: info.amountOwed,
      }))
      .sort((a, b) => b.daysOverdue - a.daysOverdue); // most urgent first

    return {
      disconnectedCount,
      disconnectedCustomers,
      disconnectedWithAmounts,
      overdueWarnings,
      totalOutstandingBalance,
      unpaidBillsCount,
    };
  },
});
