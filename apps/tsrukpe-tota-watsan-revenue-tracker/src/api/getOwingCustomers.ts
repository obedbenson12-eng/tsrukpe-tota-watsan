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

        // Calculate disconnection date using same logic as checkDisconnect.ts
        // Countdown starts from 1st of month after oldest unpaid bill's reading month
        const DAYS_BEFORE_DISCONNECT = 30;
        const RECONNECTION_FEE = 50;
        const oldestMonth = currentBills.length > 0 ? currentBills[0].month : customer.bills[0].month;
        const billDate = new Date(oldestMonth.includes('T') ? oldestMonth : oldestMonth + 'T00:00:00');
        const disconnectStart = new Date(billDate.getFullYear(), billDate.getMonth() + 1, 1);
        const disconnectDate = new Date(disconnectStart.getTime() + (DAYS_BEFORE_DISCONNECT - 1) * 24 * 60 * 60 * 1000);
        const now = new Date();
        const daysLeft = Math.ceil((disconnectDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
        const disconnectDateStr = disconnectDate.toLocaleDateString('en-GH', { day: '2-digit', month: 'long', year: 'numeric' });

        let msg = `Dear ${customer.name}, you have an outstanding water bill of GHC ${customer.totalOwed.toFixed(2)}.`;

        if (oldDebtTotal > 0 && currentTotal > 0) {
          msg += ` Old debt: GHC ${oldDebtTotal.toFixed(2)}. Current bill: GHC ${currentTotal.toFixed(2)}.`;
        } else if (oldDebtTotal > 0) {
          msg += ` This is from previous unpaid bills.`;
        }

        if (daysLeft > 0) {
          msg += ` You have ${daysLeft} day${daysLeft !== 1 ? 's' : ''} left to pay. Disconnection date: ${disconnectDateStr}.`;
        } else {
          msg += ` WARNING: Your payment is OVERDUE. You are at risk of IMMEDIATE disconnection.`;
        }

        msg += ` After disconnection, you must pay your full outstanding balance plus GHC ${RECONNECTION_FEE}.00 reconnection fee to be reactivated.`;
        msg += ` For enquiries call +233591189163. Thank you, WATSAN.`;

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
