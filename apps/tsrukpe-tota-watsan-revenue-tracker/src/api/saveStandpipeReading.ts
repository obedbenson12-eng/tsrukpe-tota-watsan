import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';

const RATE_PER_UNIT = 5;
const COMMISSION_RATE = 0.2;

export default createEndpoint({
  description: 'Records a standpipe meter reading and deducts the seller 20% commission',
  inputSchema: z.object({
    customerName: z.string(),
    meterNumber: z.string().optional(),
    readingMonth: z.string(),
    previousReading: z.number(),
    currentReading: z.number(),
    recordedBy: z.string().optional(),
    notes: z.string().optional(),
  }),
  outputSchema: z.object({
    id: z.string(),
    unitsConsumed: z.number(),
    grossAmount: z.number(),
    sellerCommission: z.number(),
    amountDue: z.number(),
    smsSent: z.boolean(),
  }),
  execute: async ({ input }) => {
    const units = Math.max(0, input.currentReading - input.previousReading);
    const gross = Math.round(units * RATE_PER_UNIT * 100) / 100;
    const commission = Math.round(gross * COMMISSION_RATE * 100) / 100;
    const due = Math.round((gross - commission) * 100) / 100;

    const rec = await zite.waterReadings.create({
      record: {
        customerName: input.customerName,
        meterNumber: input.meterNumber || null,
        readingMonth: input.readingMonth,
        previousReading: input.previousReading,
        currentReading: input.currentReading,
        unitsConsumed: units,
        ratePerUnit: RATE_PER_UNIT,
        grossAmount: gross,
        sellerCommission: commission,
        amountDue: due,
        amountPaid: 0,
        billStatus: due > 0 ? 'Unpaid' : 'Paid',
        recordedBy: input.recordedBy || null,
        notes: `Standpipe bill (20% seller commission GHC ${commission.toFixed(2)})${input.notes ? ' — ' + input.notes : ''}`,
      },
    });
    let smsSent = false;
    const pipe = await zite.customers.findOne({ filters: { fullName: input.customerName } });
    const phone = pipe?.phoneNumber?.trim() ?? '';
    if (phone.length >= 9) {
      const m = new Date(input.readingMonth.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-GH', { month: 'long', year: 'numeric' });
      const msg =
        `Standpipe ${input.customerName}, ${m} bill: ${units} units sold = GHC ${gross.toFixed(2)}. ` +
        `Your 20% commission: GHC ${commission.toFixed(2)}. Amount to pay WATSAN: GHC ${due.toFixed(2)}. ` +
        `For enquiries call +233591189163. Thank you, WATSAN.`;
      smsSent = (await sendSms(phone, msg)).sent;
    }
    return { id: rec.id, unitsConsumed: units, grossAmount: gross, sellerCommission: commission, amountDue: due, smsSent };
  },
});
