import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';

export default createEndpoint({
  description: 'Get all customers with outstanding balances, and optionally send SMS reminders',
  inputSchema: z.object({
    sendReminders: z.boolean().optional(),
    customerNames: z.array(z.string()).optional(), // if provided, send only to these
  }),
  outputSchema: z.object({
    customers: z.array(z.object({
      name: z.string(),
      phone: z.string(),
      meterNumber: z.string(),
      location: z.string(),
      status: z.string(),
      areaCode: z.string(),
      totalOwed: z.number(),
      bills: z.array(z.object({
        month: z.string(),
        amountDue: z.number(),
        amountPaid: z.number(),
        balance: z.number(),
        isOldDebt: z.boolean(),
      })),
    })),
    totalOutstanding: z.number(),
    smsSent: z.number().optional(),
    smsFailed: z.number().optional(),
  }),
  execute: async ({ input }) => {
    // Get all unpaid/partial bills
    const allBills: {
      customerName: string;
      readingMonth: string;
      amountDue: number;
      amountPaid: number;
      notes: string;
    }[] = [];

    let offset = 0;
    let hasMore = true;
    while (hasMore) {
      const batch = await zite.waterReadings.findAll({
        filters: { billStatus: { in: ['Unpaid', 'Partial'] } },
        limit: 500,
        offset,
      });
      for (const r of batch.records) {
        allBills.push({
          customerName: r.customerName ?? '',
          readingMonth: r.readingMonth ?? '',
          amountDue: r.amountDue ?? 0,
          amountPaid: r.amountPaid ?? 0,
          notes: r.notes ?? '',
        });
      }
      hasMore = batch.hasMore;
      offset += batch.records.length;
    }

    // Group by customer
    const grouped = new Map<string, typeof allBills>();
    for (const bill of allBills) {
      if (!bill.customerName) continue;
      const existing = grouped.get(bill.customerName) ?? [];
      existing.push(bill);
      grouped.set(bill.customerName, existing);
    }

    // Get customer details
    const { records: allCustomers } = await zite.customers.findAll({ limit: 2000 });
    const custMap = new Map(allCustomers.map(c => [c.fullName ?? '', c]));

    const result: {
      name: string;
      phone: string;
      meterNumber: string;
      location: string;
      status: string;
      areaCode: string;
      totalOwed: number;
      bills: { month: string; amountDue: number; amountPaid: number; balance: number; isOldDebt: boolean }[];
    }[] = [];

    for (const [name, bills] of grouped) {
      const cust = custMap.get(name);
      const billItems = bills
        .sort((a, b) => a.readingMonth.localeCompare(b.readingMonth))
        .map(b => ({
          month: b.readingMonth,
          amountDue: b.amountDue,
          amountPaid: b.amountPaid,
          balance: Math.max(0, b.amountDue - b.amountPaid),
          isOldDebt: b.notes.includes('Old debt from manual records'),
        }));

      const totalOwed = billItems.reduce((s, b) => s + b.balance, 0);
      if (totalOwed <= 0) continue;

      result.push({
        name,
        phone: cust?.phoneNumber ?? '',
        meterNumber: cust?.meterNumber ?? '',
        location: cust?.location ?? '',
        status: cust?.status ?? '',
        areaCode: cust?.areaCode ?? '',
        totalOwed,
        bills: billItems,
      });
    }

    // Sort by total owed descending
    result.sort((a, b) => b.totalOwed - a.totalOwed);

    const totalOutstanding = result.reduce((s, c) => s + c.totalOwed, 0);

    // Send SMS reminders if requested
    let smsSent = 0;
    let smsFailed = 0;

    if (input.sendReminders) {
      const targets = input.customerNames
        ? result.filter(c => input.customerNames!.includes(c.name))
        : result;

      for (const customer of targets) {
        if (!customer.phone || customer.phone.trim().length < 9) {
          smsFailed++;
          continue;
        }

        // Separate old debt and current bills
        const oldDebtBills = customer.bills.filter(b => b.isOldDebt);
        const currentBills = customer.bills.filter(b => !b.isOldDebt);
        const oldDebtTotal = oldDebtBills.reduce((s, b) => s + b.balance, 0);
        const currentTotal = currentBills.reduce((s, b) => s + b.balance, 0);

        let msg = `Dear ${customer.name}, you have an outstanding water bill of GHC ${customer.totalOwed.toFixed(2)}.`;

        if (oldDebtTotal > 0 && currentTotal > 0) {
          // Both old debt and current bill — show breakdown
          msg += ` Old debt: GHC ${oldDebtTotal.toFixed(2)}. Current bill: GHC ${currentTotal.toFixed(2)}.`;
        } else if (oldDebtTotal > 0) {
          // Only old debt, no current bill
          msg += ` This is from previous unpaid bills.`;
        }
        // If only current bill (no old debt), just show the total — no extra breakdown needed

        msg += ` Please pay within 30 days to avoid disconnection. For enquiries call +233591189163. Thank you, WATSAN.`;

        const res = await sendSms(customer.phone.trim(), msg);
        if (res.sent) smsSent++;
        else smsFailed++;
      }
    }

    return {
      customers: result,
      totalOutstanding,
      smsSent: input.sendReminders ? smsSent : undefined,
      smsFailed: input.sendReminders ? smsFailed : undefined,
    };
  },
});
