import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';

const RATE_PER_UNIT = 5;
const METER_FEE = 2;

export default createEndpoint({
  description: 'Save a water meter reading and calculate bill, then send SMS notification',
  inputSchema: z.object({
    id: z.string().optional(),
    customerName: z.string(),
    meterNumber: z.string().optional(),
    readingMonth: z.string(),
    previousReading: z.number(),
    currentReading: z.number(),
    recordedBy: z.string().optional(),
    notes: z.string().optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    id: z.string(),
    unitsConsumed: z.number(),
    amountDue: z.number(),
    meterFeeIncluded: z.boolean(),
    creditApplied: z.number().optional(),
    billStatus: z.string().optional(),
    remainingBalance: z.number().optional(),
    smsSent: z.boolean().optional(),
    smsError: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const units = Math.max(0, input.currentReading - input.previousReading);

    // Check if a meter fee bill already exists for this customer + month
    const { records: existing } = await zite.waterReadings.findAll({
      filters: {
        customerName: input.customerName,
        readingMonth: input.readingMonth,
      },
      limit: 50,
    });

    const hasMeterFee = existing.some(
      (r) => r.notes && r.notes.toLowerCase().includes('meter fee')
    );

    const meterFeeIncluded = !hasMeterFee;
    const amount = units * RATE_PER_UNIT + (meterFeeIncluded ? METER_FEE : 0);

    if (input.id) {
      await zite.waterReadings.update({
        id: input.id,
        record: {
          customerName: input.customerName,
          meterNumber: input.meterNumber,
          readingMonth: input.readingMonth,
          previousReading: input.previousReading,
          currentReading: input.currentReading,
          unitsConsumed: units,
          ratePerUnit: RATE_PER_UNIT,
          amountDue: amount,
          recordedBy: input.recordedBy,
          notes: input.notes,
        },
      });
      return { success: true, id: input.id, unitsConsumed: units, amountDue: amount, meterFeeIncluded };
    }

    // Look up customer for credit balance and phone number
    const customer = await zite.customers.findOne({ filters: { fullName: input.customerName } });

    const record = await zite.waterReadings.create({
      record: {
        customerName: input.customerName,
        meterNumber: input.meterNumber,
        readingMonth: input.readingMonth,
        previousReading: input.previousReading,
        currentReading: input.currentReading,
        unitsConsumed: units,
        ratePerUnit: RATE_PER_UNIT,
        amountDue: amount,
        billStatus: 'Unpaid',
        recordedBy: input.recordedBy,
        notes: input.notes,
      },
    });

    // ── Auto-apply credit balance ──────────────────────────────────────────
    let creditApplied = 0;
    let finalBillStatus = 'Unpaid';
    let remainingBalance = amount;

    if (customer && (customer.creditBalance ?? 0) > 0 && amount > 0) {
      const credit = customer.creditBalance ?? 0;
      creditApplied = Math.round(Math.min(credit, amount) * 100) / 100;
      const newCredit = Math.round((credit - creditApplied) * 100) / 100;
      remainingBalance = Math.round((amount - creditApplied) * 100) / 100;
      finalBillStatus = remainingBalance <= 0 ? 'Paid' : 'Partial';

      // Update the bill with amount paid from credit
      await zite.waterReadings.update({
        id: record.id,
        record: { amountPaid: creditApplied, billStatus: finalBillStatus },
      });

      // Reduce customer credit balance
      await zite.customers.update({
        id: customer.id,
        record: { creditBalance: newCredit },
      });

      // Create auditable "Credit Applied" payment record
      const year = new Date().getFullYear();
      const seq = String(Date.now()).slice(-4).padStart(4, '0');
      const creditReceiptNum = `CWSA-${year}-${seq}-CR`;
      await zite.payments.create({
        record: {
          fullName: input.customerName,
          phoneNumber: customer.phoneNumber,
          amountPaid: creditApplied,
          paymentType: 'Credit Applied',
          paymentMethod: 'Credit Balance',
          paymentDate: new Date().toISOString().slice(0, 10),
          receiptNumber: creditReceiptNum,
          status: 'Confirmed',
          notes: `Auto-applied credit to ${input.readingMonth} bill`,
          paymentTimestamp: new Date().toISOString(),
        },
      });
    }

    // ── Send billing SMS notification ──────────────────────────────────────
    let smsSent = false;
    let smsError: string | undefined;

    if (customer?.phoneNumber && customer.phoneNumber.trim().length >= 9) {
      const monthParts = input.readingMonth.slice(0, 7);
      const billDate = `${monthParts}-25`;

      let smsMessage =
        `Dear ${input.customerName}, your water bill dated ${billDate}: ` +
        `${units} units, GHC ${amount.toFixed(2)}.`;

      if (creditApplied > 0) {
        if (remainingBalance <= 0) {
          smsMessage += ` Bill fully paid from credit balance (GHC ${creditApplied.toFixed(2)} applied).`;
        } else {
          smsMessage += ` GHC ${creditApplied.toFixed(2)} credit applied. Balance: GHC ${remainingBalance.toFixed(2)}.`;
        }
      }

      smsMessage +=
        ` You have 30 days from ${billDate} to make payment to avoid disconnection.` +
        ` For enquiries call +233591189163. Thank you, WATSAN.`;

      const result = await sendSms(customer.phoneNumber.trim(), smsMessage);
      smsSent = result.sent;
      smsError = result.error;
    }

    return {
      success: true, id: record.id, unitsConsumed: units, amountDue: amount, meterFeeIncluded,
      creditApplied: creditApplied > 0 ? creditApplied : undefined,
      billStatus: creditApplied > 0 ? finalBillStatus : undefined,
      remainingBalance: creditApplied > 0 ? remainingBalance : undefined,
      smsSent, smsError,
    };
  },
});
