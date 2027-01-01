import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { applyCreditToBills } from '../utils/credit';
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
    smsSent: z.boolean().optional(),
    smsError: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const units = Math.max(0, input.currentReading - input.previousReading);

    if (!input.id) {
      const target = await zite.customers.findOne({ filters: { fullName: input.customerName } });
      if (target?.connectionType === 'Standpipe') {
        throw new Error('This is a standpipe. Record its reading on the Standpipes page so the 20% seller commission is applied.');
      }
    }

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

    // One bill per customer per month: if a standalone meter-fee bill exists, the
    // reading is merged into it so the fee and water charge sit on the same card.
    const feeBill = !input.id
      ? existing.find((r) => r.notes?.toLowerCase().includes('meter fee') && !r.unitsConsumed && !r.currentReading)
      : undefined;
    const meterFeeIncluded = !hasMeterFee || !!feeBill;
    const amount = units * RATE_PER_UNIT + (meterFeeIncluded ? METER_FEE : 0);

    if (feeBill) {
      const paid = Number(feeBill.amountPaid ?? 0);
      await zite.waterReadings.update({
        id: feeBill.id,
        record: {
          meterNumber: input.meterNumber,
          previousReading: input.previousReading,
          currentReading: input.currentReading,
          unitsConsumed: units,
          ratePerUnit: RATE_PER_UNIT,
          amountDue: amount,
          billStatus: paid >= amount ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid',
          recordedBy: input.recordedBy,
          notes: input.notes || 'Monthly water bill (includes GHC 2 meter fee)',
        },
      });
      await applyCreditToBills(input.customerName, { collectedBy: input.recordedBy });
      return { success: true, id: feeBill.id, unitsConsumed: units, amountDue: amount, meterFeeIncluded };
    }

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

    // Look up customer for phone number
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

    // Use any advance credit on the account (oldest open bill first)
    const credit = await applyCreditToBills(input.customerName, { collectedBy: input.recordedBy });

    // ── Send billing SMS notification ──────────────────────────────────────
    let smsSent = false;
    let smsError: string | undefined;

    if (customer?.phoneNumber && customer.phoneNumber.trim().length >= 9) {
      const monthParts = input.readingMonth.slice(0, 7);
      const billDate = `${monthParts}-25`;

      const smsMessage =
        `Dear ${input.customerName}, your water bill dated ${billDate}: ` +
        `${units} units, GHC ${amount.toFixed(2)}. ` +
        `You have 30 days from ${billDate} to make payment to avoid disconnection.` +
        (credit.applied > 0 ? ` Advance credit applied: GHC ${credit.applied.toFixed(2)}. Balance to pay: GHC ${credit.billBalance.toFixed(2)}. Credit left: GHC ${credit.creditBalance.toFixed(2)}.` : '') +
        ` For enquiries call +233591189163. Thank you, WATSAN.`;

      const result = await sendSms(customer.phoneNumber.trim(), smsMessage);
      smsSent = result.sent;
      smsError = result.error;
    }

    return {
      success: true, id: record.id, unitsConsumed: units, amountDue: amount, meterFeeIncluded,
      smsSent, smsError,
    };
  },
});
