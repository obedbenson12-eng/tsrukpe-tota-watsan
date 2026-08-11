import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';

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
      const c = await zite.customers.findOne({ filters: { fullName: input.customerName } });
      customersToCheck = c ? [c] : [];
    } else {
      const result = await zite.customers.findAll({ filters: { status: 'Active' }, limit: 500 });
      customersToCheck = result.records;
    }

    const now = new Date();
    const disconnectedNames: string[] = [];

    for (const customer of customersToCheck) {
      if (customer.status !== 'Active') continue;
      if (!customer.fullName) continue;

      const { records } = await zite.waterReadings.findAll({
        filters: { customerName: customer.fullName },
        limit: 100,
      });

      // Only consider real water usage bills — skip old debts, meter-fee-only bills
      const openBills = records.filter((r) => {
        if (r.billStatus !== 'Unpaid' && r.billStatus !== 'Partial') return false;
        // Skip old debts from manual records
        if (r.notes && r.notes.includes('Old debt from manual records')) return false;
        // Skip meter fee bills (auto-generated for inactive customers)
        if (r.notes && r.notes.toLowerCase().includes('meter fee')) return false;
        // Skip all-zero readings with zero rate
        if (
          (r.previousReading ?? 0) === 0 &&
          (r.currentReading ?? 0) === 0 &&
          (r.unitsConsumed ?? 0) === 0 &&
          (r.ratePerUnit ?? 0) === 0
        ) return false;
        return true;
      });
      if (openBills.length === 0) continue;

      // Sort ascending — oldest first
      openBills.sort((a, b) => (a.readingMonth ?? '').localeCompare(b.readingMonth ?? ''));
      const oldest = openBills[0];
      if (!oldest.readingMonth) continue;

      const billDate = new Date(
        oldest.readingMonth.includes('T') ? oldest.readingMonth : oldest.readingMonth + 'T00:00:00'
      );
      if (isNaN(billDate.getTime())) continue;

      // Disconnection starts from the 28th of the billing month
      // (bills are due on the 25th, grace period ends on the 28th, then 30 days countdown)
      const disconnectStart = new Date(billDate.getFullYear(), billDate.getMonth(), 28);
      // If the bill date is after the 28th (shouldn't normally happen), use next month's 28th
      if (billDate.getDate() > 28) {
        disconnectStart.setMonth(disconnectStart.getMonth() + 1);
      }

      const daysDiff = (now.getTime() - disconnectStart.getTime()) / (1000 * 60 * 60 * 24);

      if (daysDiff >= DAYS_BEFORE_DISCONNECT) {
        await zite.customers.update({ id: customer.id, record: { status: 'Disconnected' } });
        disconnectedNames.push(customer.fullName);

        // Send disconnection SMS
        if (customer.phoneNumber && customer.phoneNumber.trim().length >= 9) {
          const totalOwed = openBills.reduce(
            (sum, b) => sum + Math.max(0, (b.amountDue ?? 0) - (b.amountPaid ?? 0)), 0
          );
          await sendSms(
            customer.phoneNumber.trim(),
            `${customer.fullName}, your water connection has been DISCONNECTED due to unpaid bills of GHC ${totalOwed.toFixed(2)}. ` +
            `Please pay your outstanding balance and reconnection fee (GHC 50) to restore service. ` +
            `For enquiries call +233591189163. Thank you, WATSAN.`
          );
        }
      }
    }

    return {
      checked: customersToCheck.length,
      disconnected: disconnectedNames.length,
      disconnectedNames,
    };
  },
});
