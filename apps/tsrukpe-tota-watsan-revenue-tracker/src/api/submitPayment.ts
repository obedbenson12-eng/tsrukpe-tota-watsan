import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';

const RECONNECTION_FEE = 50;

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

  // Check if the customer has real water usage bills (not just meter fee bills)
  const hasRealUsageBills = bills.some(
    (r) => !(r.notes && r.notes.toLowerCase().includes('meter fee'))
      && !((r.previousReading ?? 0) === 0 && (r.currentReading ?? 0) === 0 && (r.unitsConsumed ?? 0) === 0 && (r.amountDue ?? 0) <= 2)
  );

  if (hasRealUsageBills) {
    // Had actual water usage bills → system-disconnected, requires reconnection fee
    const { records: reconPayments } = await zite.payments.findAll({
      filters: { fullName: customerName, paymentType: 'Reconnection Fee' },
      limit: 10,
    });
    if (reconPayments.length === 0) return false;
  }
  // Only meter fee bills or no bills = no reconnection fee required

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
    debtPaid: z.number().optional(),
    reconnectionFeePaid: z.number().optional(),
    reconnectionReceiptNumber: z.string().optional(),
    creditBalance: z.number().optional(),
  }),
  execute: async ({ input }) => {
    const year = new Date().getFullYear();
    const seq = String(Date.now()).slice(-4).padStart(4, '0');
    const receiptNum = `CWSA-${year}-${seq}`;
    const timestamp = new Date().toISOString();

    let billUpdated = false;
    let billStatus: string | undefined;
    let billBalance: number | undefined;
    let debtPaid: number | undefined;
    let reconnectionFeePaid: number | undefined;
    let reconnectionReceiptNumber: string | undefined;
    let primaryId = '';
    let creditBalance: number | undefined;
    let creditAppliedAmount = 0;

    if (input.paymentType === 'Reconnection Payment') {
      // ── Combined reconnection: split into bill debt + GHC 50 fee ──────────
      const { records } = await zite.waterReadings.findAll({
        filters: { customerName: input.fullName },
        limit: 100,
      });

      const openBills = records.filter(r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial');
      openBills.sort((a, b) => (a.readingMonth ?? '').localeCompare(b.readingMonth ?? ''));

      const actualDebt = Math.max(0, Math.round((input.amountPaid - RECONNECTION_FEE) * 100) / 100);

      // Apply debt portion to bills (oldest first)
      if (actualDebt > 0) {
        let remaining = actualDebt;
        for (const bill of openBills) {
          if (remaining <= 0) break;
          const prevPaid = bill.amountPaid ?? 0;
          const amountDue = bill.amountDue ?? 0;
          const billOwed = Math.max(0, amountDue - prevPaid);
          if (billOwed <= 0) continue;
          const applying = Math.min(remaining, billOwed);
          const newPaid = prevPaid + applying;
          remaining -= applying;
          const newStatus: 'Paid' | 'Partial' = newPaid >= amountDue ? 'Paid' : 'Partial';
          await zite.waterReadings.update({ id: bill.id, record: { amountPaid: newPaid, billStatus: newStatus } });
          billUpdated = true;
        }

        // Record 1: bill debt payment
        const billRecord = await zite.payments.create({
          record: {
            fullName: input.fullName,
            housePlotNumber: input.housePlotNumber,
            phoneNumber: input.phoneNumber,
            amountPaid: actualDebt,
            paymentType: 'Monthly Water Bill',
            paymentMethod: input.paymentMethod,
            paymentDate: input.paymentDate,
            receiptNumber: receiptNum,
            collectedBy: input.collectedBy,
            status: 'Confirmed',
            notes: `Reconnection payment — bill debt portion${input.notes ? ` (${input.notes})` : ''}`,
            paymentTimestamp: timestamp,
          },
        });
        primaryId = billRecord.id;
      }

      // Record 2: reconnection fee (separate entry for clean accounting)
      const reconSeq = String(Date.now() + 1).slice(-4).padStart(4, '0');
      const reconReceiptNum = `CWSA-${year}-${reconSeq}-R`;
      const reconRecord = await zite.payments.create({
        record: {
          fullName: input.fullName,
          housePlotNumber: input.housePlotNumber,
          phoneNumber: input.phoneNumber,
          amountPaid: RECONNECTION_FEE,
          paymentType: 'Reconnection Fee',
          paymentMethod: input.paymentMethod,
          paymentDate: input.paymentDate,
          receiptNumber: reconReceiptNum,
          collectedBy: input.collectedBy,
          status: 'Confirmed',
          notes: `Reconnection payment — fee portion${input.notes ? ` (${input.notes})` : ''}`,
          paymentTimestamp: timestamp,
        },
      });
      if (!primaryId) primaryId = reconRecord.id;

      debtPaid = actualDebt;
      reconnectionFeePaid = RECONNECTION_FEE;
      reconnectionReceiptNumber = reconReceiptNum;

      // Recalculate remaining balance
      const updated = await zite.waterReadings.findAll({ filters: { customerName: input.fullName }, limit: 100 });
      const stillOpen = updated.records.filter(r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial');
      billBalance = stillOpen.reduce((sum, r) => sum + Math.max(0, (r.amountDue ?? 0) - (r.amountPaid ?? 0)), 0);
      billStatus = billBalance === 0 ? 'Paid' : 'Partial';
      if (billBalance === 0) billUpdated = true;

    } else {
      // ── Standard single payment ───────────────────────────────────────────
      const record = await zite.payments.create({
        record: {
          fullName: input.fullName,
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
        // Look up customer to get existing credit balance
        const customer = await zite.customers.findOne({ filters: { fullName: input.fullName } });
        const existingCredit = Math.max(0, customer?.creditBalance ?? 0);

        const { records } = await zite.waterReadings.findAll({
          filters: { customerName: input.fullName },
          limit: 100,
        });

        const openBills = records.filter(r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial');
        openBills.sort((a, b) => (a.readingMonth ?? '').localeCompare(b.readingMonth ?? ''));

        // Prevent overpayment: cap at total outstanding balance (minus existing credit)
        const totalOwed = openBills.reduce((s, r) => s + Math.max(0, (r.amountDue ?? 0) - (r.amountPaid ?? 0)), 0);
        const maxAllowed = Math.max(0, totalOwed - existingCredit);
        if (totalOwed > 0 && input.amountPaid > maxAllowed + 0.01) {
          throw new Error(`Amount exceeds outstanding balance. Maximum payable: GHC ${maxAllowed.toFixed(2)}`);
        }

        if (openBills.length > 0) {
          // Total funds = cash paid + any existing credit on the account
          let remaining = input.amountPaid + existingCredit;
          // Track how much of the existing credit is actually used
          let creditUsed = 0;

          for (const bill of openBills) {
            if (remaining <= 0) break;
            const prevPaid = bill.amountPaid ?? 0;
            const amountDue = bill.amountDue ?? 0;
            const billOwed = Math.max(0, amountDue - prevPaid);
            if (billOwed <= 0) continue;

            const applying = Math.min(remaining, billOwed);
            const newPaid = prevPaid + applying;
            remaining -= applying;

            const newStatus: 'Paid' | 'Partial' = newPaid >= amountDue ? 'Paid' : 'Partial';
            await zite.waterReadings.update({
              id: bill.id,
              record: { amountPaid: newPaid, billStatus: newStatus },
            });
            billUpdated = true;
            billStatus = newStatus;
          }

          // Calculate how much credit was consumed (not leftover)
          creditUsed = Math.round(Math.min(existingCredit, existingCredit - Math.max(0, remaining - input.amountPaid)) * 100) / 100;
          // Simpler: creditUsed = existingCredit minus whatever credit remains after bills
          // remaining is what's left after paying all bills from (cash + credit)
          // If remaining >= 0, then creditUsed = existingCredit - max(0, remaining - input.amountPaid) is wrong.
          // Let's recalculate: total spent = (input.amountPaid + existingCredit) - remaining
          // Credit portion of that = min(existingCredit, totalSpent)... but cash is spent first conceptually.
          // Actually: cash is spent first, credit fills the gap.
          const totalSpent = (input.amountPaid + existingCredit) - remaining;
          const cashSpent = Math.min(input.amountPaid, totalSpent);
          creditUsed = Math.round((totalSpent - cashSpent) * 100) / 100;

          // Create a "Credit Applied" payment record if credit was used
          creditAppliedAmount = creditUsed;
          if (creditUsed > 0) {
            const creditSeq = String(Date.now() + 2).slice(-4).padStart(4, '0');
            const creditReceiptNum = `CWSA-${year}-${creditSeq}-CR`;
            await zite.payments.create({
              record: {
                fullName: input.fullName,
                housePlotNumber: input.housePlotNumber,
                phoneNumber: input.phoneNumber,
                amountPaid: creditUsed,
                paymentType: 'Credit Applied',
                paymentMethod: 'Credit Balance',
                paymentDate: input.paymentDate,
                receiptNumber: creditReceiptNum,
                collectedBy: input.collectedBy,
                status: 'Confirmed',
                notes: `Credit balance applied to bills${input.notes ? ` (${input.notes})` : ''}`,
                paymentTimestamp: timestamp,
              },
            });
          }

          // Store any leftover as credit balance on the customer
          const newCredit = Math.round(remaining * 100) / 100;
          if (customer) {
            await zite.customers.update({ id: customer.id, record: { creditBalance: newCredit } });
          }
          creditBalance = newCredit;

          const updatedRecords = await zite.waterReadings.findAll({
            filters: { customerName: input.fullName },
            limit: 100,
          });
          const stillOpen = updatedRecords.records.filter(
            r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial'
          );
          billBalance = stillOpen.reduce(
            (sum, r) => sum + Math.max(0, (r.amountDue ?? 0) - (r.amountPaid ?? 0)),
            0
          );
          if (billBalance === 0 && billUpdated) billStatus = 'Paid';
          else if (billBalance > 0 && billUpdated) billStatus = 'Partial';
        } else if (existingCredit > 0 || input.amountPaid > 0) {
          // No open bills — entire payment + existing credit becomes credit
          const newCredit = Math.round((input.amountPaid + existingCredit) * 100) / 100;
          if (customer) {
            await zite.customers.update({ id: customer.id, record: { creditBalance: newCredit } });
          }
          creditBalance = newCredit;
        }
      }
    }

    // ── Auto-reactivation check ──────────────────────────────────────────────
    const customerReactivated = await tryReactivate(input.fullName);

    // ── SMS ──────────────────────────────────────────────────────────────────
    let smsSent = false;
    let smsError: string | undefined;

    // Use input phone number, or look it up from the customer record
    let smsPhone = input.phoneNumber?.trim() ?? '';
    if (smsPhone.length < 9) {
      const cust = await zite.customers.findOne({ filters: { fullName: input.fullName } });
      smsPhone = cust?.phoneNumber?.trim() ?? '';
    }

    if (smsPhone.length >= 9) {
      const formattedAmount = input.amountPaid.toFixed(2);
      const formattedDate = new Date(timestamp).toLocaleString('en-GH', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true,
      });

      let smsMessage: string;

      if (input.paymentType === 'Reconnection Payment' && debtPaid !== undefined) {
        smsMessage =
          `${input.fullName}, GHC ${formattedAmount} reconnection payment received. ` +
          `Receipt ${receiptNum}. ${formattedDate}.`;
        if (customerReactivated) smsMessage += ` Connection reactivated.`;
        smsMessage += ` For enquiries call +233591189163. Thank you, WATSAN.`;
      } else {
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
        smsMessage += ` For enquiries call +233591189163. Thank you, WATSAN.`;
      }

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
      debtPaid,
      reconnectionFeePaid,
      reconnectionReceiptNumber,
      creditBalance,
    };
  },
});
