import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';
import { addCredit, applyCreditToBills } from '../utils/credit';

/** Check if a disconnected customer qualifies for auto-reactivation and do it */
async function tryReactivate(customerName: string): Promise<boolean> {
  const customer = await zite.customers.findOne({ filters: { fullName: customerName } });
  if (!customer || customer.status !== 'Disconnected') return false;

  // All water bills must be cleared
  const { records: bills } = await zite.waterReadings.findAll({
    filters: { customerName },
    limit: 100,
  });
  const hasOpenBills = bills.some(
    (r) => r.billStatus === 'Unpaid' || r.billStatus === 'Partial'
  );
  if (hasOpenBills) return false;

  await zite.customers.update({ id: customer.id, record: { status: 'Active' } });
  return true;
}

export default createEndpoint({
  description: 'Submit a new payment record, apply to oldest bills first, send SMS, and auto-reactivate if eligible',
  inputSchema: z.object({
    fullName: z.string(),
    housePlotNumber: z.string().optional(),
    phoneNumber: z.string().optional(),
    amountPaid: z.number(),
    paymentType: z.string(),
    paymentMethod: z.string(),
    paymentDate: z.string(),
    collectedBy: z.string().optional(),
    notes: z.string().optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    id: z.string(),
    receiptNumber: z.string(),
    timestamp: z.string(),
    smsSent: z.boolean(),
    smsError: z.string().optional(),
    billUpdated: z.boolean(),
    billStatus: z.string().optional(),
    billBalance: z.number().optional(),
    customerReactivated: z.boolean().optional(),
    creditBalance: z.number().optional(),
  }),
  execute: async ({ input }) => {
    const matchedCustomers = await zite.customers.findAll({
      filters: { fullName: input.fullName, phoneNumber: input.phoneNumber ?? '' },
      limit: 2,
    });
    const linkedMeterNumber = matchedCustomers.records.length === 1
      ? String(matchedCustomers.records[0].meterNumber ?? '')
      : '';

    const year = new Date().getFullYear();
    const seq = String(Date.now()).slice(-4).padStart(4, '0');
    const receiptNum = `CWSA-${year}-${seq}`;
    const timestamp = new Date().toISOString();

    let billUpdated = false;
    let billStatus: string | undefined;
    let billBalance: number | undefined;
    let primaryId = '';
    let creditBalance: number | undefined;
    let creditAppliedAmount = 0;

    // ── Standard single payment ───────────────────────────────────────────
    const record = await zite.payments.create({
      record: {
        fullName: input.fullName,
        meterNumber: linkedMeterNumber || undefined,
        housePlotNumber: input.housePlotNumber,
        phoneNumber: input.phoneNumber,
        amountPaid: input.amountPaid,
        paymentType: input.paymentType,
        paymentMethod: input.paymentMethod,
        paymentDate: input.paymentDate,
        receiptNumber: receiptNum,
        collectedBy: input.collectedBy,
        status: 'Confirmed',
        notes: input.notes,
        paymentTimestamp: timestamp,
      },
    });
    primaryId = record.id;

    if (input.paymentType === 'Monthly Water Bill') {
      // 1. Any advance credit already on the account settles the oldest bills first
      const pre = await applyCreditToBills(input.fullName, { paymentDate: input.paymentDate, collectedBy: input.collectedBy });
      creditAppliedAmount = pre.applied;
      if (pre.applied > 0) billUpdated = true;

      // 2. The cash settles the remaining bills, oldest month first
      const { records } = await zite.waterReadings.findAll({ filters: { customerName: input.fullName }, limit: 500 });
      const openBills = records
        .filter(r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial')
        .sort((a, b) => (a.readingMonth ?? '').localeCompare(b.readingMonth ?? ''));

      let remaining = input.amountPaid;
      let owedAfter = 0;
      for (const bill of openBills) {
        const prevPaid = bill.amountPaid ?? 0;
        const amountDue = bill.amountDue ?? 0;
        const billOwed = Math.max(0, amountDue - prevPaid);
        if (billOwed <= 0) continue;
        const applying = Math.min(Math.max(0, remaining), billOwed);
        owedAfter += billOwed - applying;
        if (applying <= 0) continue;
        const newPaid = Math.round((prevPaid + applying) * 100) / 100;
        remaining -= applying;
        const newStatus: 'Paid' | 'Partial' = newPaid >= amountDue - 0.001 ? 'Paid' : 'Partial';
        await zite.waterReadings.update({ id: bill.id, record: { amountPaid: newPaid, billStatus: newStatus } });
        billUpdated = true;
      }
      remaining = Math.round(remaining * 100) / 100;
      billBalance = Math.round(owedAfter * 100) / 100;
      if (billUpdated) billStatus = billBalance > 0 ? 'Partial' : 'Paid';

      // 3. Anything left over is saved as advance credit for future bills
      creditBalance = pre.creditBalance;
      if (remaining > 0) creditBalance = (await addCredit(input.fullName, remaining)) ?? creditBalance;
    }

    // ── Auto-reactivation check ──────────────────────────────────────────────
    const customerReactivated = await tryReactivate(input.fullName);

    // ── SMS ──────────────────────────────────────────────────────────────────
    let smsSent = false;
    let smsError: string | undefined;

    // Use input phone number, or look it up from the customer record
    let smsPhone = input.phoneNumber?.trim() ?? '';
    const payer = await zite.customers.findOne({ filters: { fullName: input.fullName } });
    const isStandpipe = payer?.connectionType === 'Standpipe';
    if (smsPhone.length < 9) {
      smsPhone = payer?.phoneNumber?.trim() ?? '';
    }

    if (smsPhone.length >= 9) {
      const formattedAmount = input.amountPaid.toFixed(2);
      const formattedDate = new Date(timestamp).toLocaleString('en-GH', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true,
      });

      let smsMessage: string;

      if (creditAppliedAmount > 0) {
        smsMessage =
          `${input.fullName}, GHC ${formattedAmount} cash received + GHC ${creditAppliedAmount.toFixed(2)} credit applied for ${input.paymentType}. ` +
          `Receipt ${receiptNum}. ${formattedDate}.`;
      } else {
        smsMessage =
          `${input.fullName}, GHC ${formattedAmount} payment received for ${input.paymentType}. ` +
          `Receipt ${receiptNum}. ${formattedDate}.`;
      }
      if (billUpdated && billBalance !== undefined) {
        if (billBalance > 0) smsMessage += ` Balance: GHC ${billBalance.toFixed(2)}.`;
        else smsMessage += ` Bill fully paid.`;
      }
      if (creditBalance !== undefined && creditBalance > 0) {
        smsMessage += ` Credit balance: GHC ${creditBalance.toFixed(2)}.`;
      }
      if (customerReactivated) smsMessage += ` Connection reactivated.`;
      if (isStandpipe) {
        const { rows } = await zite.sql({
          query: `SELECT "readingMonth", "grossAmount", "sellerCommission" FROM "WaterReadings"
                  WHERE "customerName" = $1 AND COALESCE("sellerCommission", 0) > 0
                  ORDER BY "readingMonth" DESC NULLS LAST, created_at DESC LIMIT 1`,
          params: [input.fullName],
        });
        const last = rows[0] as any;
        if (last) {
          const m = new Date(String(last.readingMonth).slice(0, 10) + 'T00:00:00').toLocaleDateString('en-GH', { month: 'long', year: 'numeric' });
          smsMessage = smsMessage.replace(`${input.fullName}, `, `Standpipe ${input.fullName}, `) +
            ` ${m}: water sold GHC ${Number(last.grossAmount).toFixed(2)}, your 20% commission GHC ${Number(last.sellerCommission).toFixed(2)}.`;
        }
      }
      smsMessage += ` For enquiries call +233591189163. Thank you, WATSAN.`;

      const result = await sendSms(smsPhone, smsMessage);
      smsSent = result.sent;
      smsError = result.error;
    }

    return {
      success: true,
      id: primaryId,
      receiptNumber: receiptNum,
      timestamp,
      smsSent,
      smsError,
      billUpdated,
      billStatus,
      billBalance,
      customerReactivated,
      creditBalance,
    };
  },
});
