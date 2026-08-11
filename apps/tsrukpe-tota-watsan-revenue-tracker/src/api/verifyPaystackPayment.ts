import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';

const RECONNECTION_FEE = 50;

/** Check if a disconnected customer qualifies for auto-reactivation and do it */
async function tryReactivate(customerName: string): Promise<boolean> {
  const customer = await zite.customers.findOne({ filters: { fullName: customerName } });
  if (!customer || customer.status !== 'Disconnected') return false;

  const { records: bills } = await zite.waterReadings.findAll({
    filters: { customerName },
    limit: 100,
  });
  const hasOpenBills = bills.some(
    (r) => r.billStatus === 'Unpaid' || r.billStatus === 'Partial'
  );
  if (hasOpenBills) return false;

  const hasBillHistory = bills.length > 0;

  if (hasBillHistory) {
    // Previously connected and billed → system-disconnected, requires reconnection fee
    const { records: reconPayments } = await zite.payments.findAll({
      filters: { fullName: customerName, paymentType: 'Reconnection Fee' },
      limit: 10,
    });
    if (reconPayments.length === 0) return false;
  }
  // No bill history = manually registered as Disconnected by staff — no reconnection fee required

  await zite.customers.update({ id: customer.id, record: { status: 'Active' } });
  return true;
}

export default createEndpoint({
  description: 'Verify a Paystack charge reference, save to DB if successful, and auto-reactivate if eligible',
  inputSchema: z.object({
    reference: z.string(),
    customerName: z.string(),
    customerLocation: z.string().optional(),
    phoneNumber: z.string().optional(),
    paymentType: z.string(),
    collectedBy: z.string().optional(),
  }),
  outputSchema: z.object({
    verified: z.boolean(),
    status: z.string(),
    receiptNumber: z.string().optional(),
    amount: z.number().optional(),
    billUpdated: z.boolean().optional(),
    billStatus: z.string().optional(),
    billBalance: z.number().optional(),
    customerReactivated: z.boolean().optional(),
    timestamp: z.string().optional(),
    debtPaid: z.number().optional(),
    reconnectionFeePaid: z.number().optional(),
    reconnectionReceiptNumber: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(input.reference)}`,
      { headers: { Authorization: `Bearer ${process.env.ZITE_PAYSTACK_SECRET_KEY}` } }
    );
    const json = await res.json() as {
      status: boolean;
      data?: { status: string; amount: number; paid_at?: string };
    };

    if (!json.status || !json.data) return { verified: false, status: 'unknown' };
    const txStatus = json.data.status;
    if (txStatus !== 'success') return { verified: false, status: txStatus };

    const amountGHS = json.data.amount / 100;
    const timestamp = json.data.paid_at ?? new Date().toISOString();
    const year = new Date().getFullYear();
    const seq = String(Date.now()).slice(-4).padStart(4, '0');
    const receiptNum = `CWSA-${year}-${seq}`;
    const paymentDate = timestamp.split('T')[0];

    let billUpdated = false;
    let billStatus: string | undefined;
    let billBalance: number | undefined;
    let debtPaid: number | undefined;
    let reconnectionFeePaid: number | undefined;
    let reconnectionReceiptNumber: string | undefined;

    if (input.paymentType === 'Reconnection Payment') {
      // ── Combined reconnection: split into bill debt + GHC 50 fee ──────────
      const { records } = await zite.waterReadings.findAll({
        filters: { customerName: input.customerName },
        limit: 100,
      });

      const openBills = records.filter(r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial');
      openBills.sort((a, b) => (a.readingMonth ?? '').localeCompare(b.readingMonth ?? ''));

      const actualDebt = Math.max(0, Math.round((amountGHS - RECONNECTION_FEE) * 100) / 100);

      // Apply debt portion to bills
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
        await zite.payments.create({
          record: {
            fullName: input.customerName,
            housePlotNumber: input.customerLocation,
            phoneNumber: input.phoneNumber,
            amountPaid: actualDebt,
            paymentType: 'Monthly Water Bill',
            paymentMethod: 'Mobile Money',
            paymentDate,
            receiptNumber: receiptNum,
            collectedBy: input.collectedBy ?? 'Customer (Online)',
            status: 'Confirmed',
            notes: `Reconnection payment (bill debt) — Paystack ref: ${input.reference}`,
            paymentTimestamp: timestamp,
          },
        });
      }

      // Record 2: reconnection fee
      const reconSeq = String(Date.now() + 1).slice(-4).padStart(4, '0');
      const reconReceiptNum = `CWSA-${year}-${reconSeq}-R`;
      await zite.payments.create({
        record: {
          fullName: input.customerName,
          housePlotNumber: input.customerLocation,
          phoneNumber: input.phoneNumber,
          amountPaid: RECONNECTION_FEE,
          paymentType: 'Reconnection Fee',
          paymentMethod: 'Mobile Money',
          paymentDate,
          receiptNumber: reconReceiptNum,
          collectedBy: input.collectedBy ?? 'Customer (Online)',
          status: 'Confirmed',
          notes: `Reconnection payment (fee) — Paystack ref: ${input.reference}`,
          paymentTimestamp: timestamp,
        },
      });

      debtPaid = actualDebt;
      reconnectionFeePaid = RECONNECTION_FEE;
      reconnectionReceiptNumber = reconReceiptNum;

      const updated = await zite.waterReadings.findAll({ filters: { customerName: input.customerName }, limit: 100 });
      const stillOpen = updated.records.filter(r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial');
      billBalance = stillOpen.reduce((sum, r) => sum + Math.max(0, (r.amountDue ?? 0) - (r.amountPaid ?? 0)), 0);
      billStatus = billBalance === 0 ? 'Paid' : 'Partial';
      if (billBalance === 0) billUpdated = true;

    } else {
      // ── Standard payment ─────────────────────────────────────────────────
      await zite.payments.create({
        record: {
          fullName: input.customerName,
          housePlotNumber: input.customerLocation,
          phoneNumber: input.phoneNumber,
          amountPaid: amountGHS,
          paymentType: input.paymentType,
          paymentMethod: 'Mobile Money',
          paymentDate,
          receiptNumber: receiptNum,
          collectedBy: input.collectedBy ?? 'Customer (Online)',
          status: 'Confirmed',
          notes: `Paystack ref: ${input.reference}`,
          paymentTimestamp: timestamp,
        },
      });

      if (input.paymentType === 'Monthly Water Bill') {
        const { records } = await zite.waterReadings.findAll({
          filters: { customerName: input.customerName },
          limit: 100,
        });

        const openBills = records.filter(r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial');
        openBills.sort((a, b) => (a.readingMonth ?? '').localeCompare(b.readingMonth ?? ''));

        if (openBills.length > 0) {
          let remaining = amountGHS;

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

          const updatedRecords = await zite.waterReadings.findAll({
            filters: { customerName: input.customerName },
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
        }
      }
    }

    // ── Auto-reactivation check ──────────────────────────────────────────────
    const customerReactivated = await tryReactivate(input.customerName);

    // ── Send reconnection SMS if reactivated ────────────────────────────────
    if (customerReactivated) {
      let smsPhone = input.phoneNumber?.trim() ?? '';
      if (smsPhone.length < 9) {
        const cust = await zite.customers.findOne({ filters: { fullName: input.customerName } });
        smsPhone = cust?.phoneNumber?.trim() ?? '';
      }
      if (smsPhone.length >= 9) {
        await sendSms(smsPhone,
          `${input.customerName}, your water connection has been RECONNECTED. Your account is now active. For enquiries call +233591189163. Thank you, WATSAN.`
        );
      }
    }

    return {
      verified: true,
      status: 'success',
      receiptNumber: receiptNum,
      amount: amountGHS,
      billUpdated,
      billStatus,
      billBalance,
      customerReactivated,
      timestamp,
      debtPaid,
      reconnectionFeePaid,
      reconnectionReceiptNumber,
    };
  },
});
