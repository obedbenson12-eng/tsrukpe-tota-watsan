import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';

async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export default createEndpoint({
  description: 'Verify a customer Paystack payment against its meter-bound metadata and allocate it once to that customer bills.',
  inputSchema: z.object({
    meterNumber: z.string().trim().min(1).max(80),
    sessionToken: z.string().regex(/^[a-f0-9]{64}$/i),
    reference: z.string().min(8).max(120),
  }),
  outputSchema: z.object({
    verified: z.boolean(),
    status: z.string(),
    amount: z.number().optional(),
    receiptNumber: z.string().optional(),
    billBalance: z.number().optional(),
  }),
  execute: async ({ input }) => {
    const meterNumber = input.meterNumber.trim();
    const customers = await zite.customers.findAll({ filters: { meterNumber }, limit: 2 });
    if (customers.records.length !== 1) return { verified: false, status: 'customer_not_found' };
    const customer = customers.records[0];

    const tokenHash = await hashSessionToken(input.sessionToken);
    const sessions = await zite.smsVerificationCodes.findAll({
      filters: { meterNumber, verified: true, recordType: 'Session' },
      limit: 100,
    });
    const sessionValid = sessions.records.some((record) =>
      record.code === tokenHash && record.expiresAt && new Date(record.expiresAt).getTime() > Date.now()
    );
    if (!sessionValid) return { verified: false, status: 'session_expired' };

    const secret = process.env.ZITE_PAYSTACK_SECRET_KEY;
    if (!secret) return { verified: false, status: 'payment_not_configured' };
    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(input.reference)}`,
      { headers: { Authorization: `Bearer ${secret}` } },
    );
    const payload = await response.json() as {
      status?: boolean;
      data?: {
        status?: string;
        amount?: number;
        currency?: string;
        paid_at?: string;
        reference?: string;
        metadata?: Record<string, unknown>;
      };
    };
    const tx = payload.data;
    if (!response.ok || !payload.status || !tx) return { verified: false, status: 'verification_failed' };
    if (tx.status !== 'success') return { verified: false, status: tx.status ?? 'not_successful' };
    if (tx.reference !== input.reference || tx.currency !== 'GHS' || !Number.isFinite(tx.amount) || Number(tx.amount) <= 0) {
      return { verified: false, status: 'transaction_details_invalid' };
    }

    const metadata = tx.metadata ?? {};
    if (
      metadata.source !== 'watsan_customer_portal' ||
      metadata.meterNumber !== meterNumber ||
      metadata.customerRecordId !== customer.id ||
      metadata.paymentType !== 'Monthly Water Bill'
    ) {
      return { verified: false, status: 'customer_or_payment_mismatch' };
    }

    const existing = await zite.payments.findAll({ filters: { paystackReference: input.reference }, limit: 1 });
    let payment = existing.records[0];
    const amountGHS = Math.round((Number(tx.amount) / 100) * 100) / 100;
    const timestamp = tx.paid_at ?? new Date().toISOString();
    const paymentDate = timestamp.split('T')[0];
    const receiptNumber = payment?.receiptNumber ?? `WATSAN-${input.reference.slice(-12).toUpperCase()}`;

    if (payment?.status === 'Confirmed') {
      const { records } = await zite.waterReadings.findAll({ filters: { meterNumber }, limit: 200 });
      const balance = records.reduce((sum, bill) =>
        sum + Math.max(0, Number(bill.amountDue ?? 0) - Number(bill.amountPaid ?? 0)), 0);
      return { verified: true, status: 'already_recorded', amount: amountGHS, receiptNumber, billBalance: Math.round(balance * 100) / 100 };
    }

    if (!payment) {
      payment = await zite.payments.create({
        record: {
          fullName: String(customer.fullName ?? ''),
          meterNumber,
          phoneNumber: String(customer.phoneNumber ?? ''),
          amountPaid: amountGHS,
          paymentType: 'Monthly Water Bill',
          paymentMethod: 'Mobile Money',
          paymentDate,
          receiptNumber,
          paystackReference: input.reference,
          collectedBy: 'Customer Portal',
          status: 'Processing',
          notes: 'Paystack payment verified; bill allocation in progress.',
          paymentTimestamp: timestamp,
        },
      });
    }

    const { records: bills } = await zite.waterReadings.findAll({ filters: { meterNumber }, limit: 200 });
    const openBills = bills
      .filter((bill) => bill.billStatus === 'Unpaid' || bill.billStatus === 'Partial')
      .sort((a, b) => String(a.readingMonth ?? '').localeCompare(String(b.readingMonth ?? '')));

    const markerPrefix = `WATSAN_PAYSTACK:${input.reference}:`;
    let remaining = amountGHS;
    for (const bill of openBills) {
      const notes = String(bill.notes ?? '');
      const existingMarker = notes.split('\n').find((line) => line.startsWith(markerPrefix));
      if (existingMarker) {
        const alreadyApplied = Number(existingMarker.slice(markerPrefix.length));
        if (Number.isFinite(alreadyApplied)) remaining = Math.max(0, remaining - alreadyApplied);
        continue;
      }
      if (remaining <= 0) break;
      const due = Number(bill.amountDue ?? 0);
      const paid = Number(bill.amountPaid ?? 0);
      const owed = Math.max(0, due - paid);
      if (owed <= 0) continue;
      const applying = Math.min(remaining, owed);
      const newPaid = Math.round((paid + applying) * 100) / 100;
      const newStatus = newPaid >= due ? 'Paid' : 'Partial';
      await zite.waterReadings.update({
        id: bill.id,
        record: {
          amountPaid: newPaid,
          billStatus: newStatus,
          notes: [notes, `${markerPrefix}${applying.toFixed(2)}`].filter(Boolean).join('\n'),
        },
      });
      remaining = Math.max(0, Math.round((remaining - applying) * 100) / 100);
    }

    // If another payment cleared some bills after this checkout began, keep any
    // remainder as customer credit, but apply it only once using a durable marker.
    if (remaining > 0) {
      const creditMarker = `WATSAN_PAYSTACK_CREDIT:${input.reference}:${remaining.toFixed(2)}`;
      const customerNotes = String(customer.notes ?? '');
      if (!customerNotes.includes(`WATSAN_PAYSTACK_CREDIT:${input.reference}:`)) {
        const currentCredit = Number(customer.creditBalance ?? 0);
        await zite.customers.update({
          id: customer.id,
          record: {
            creditBalance: Math.round((currentCredit + remaining) * 100) / 100,
            notes: [customerNotes, creditMarker].filter(Boolean).join('\n'),
          },
        });
      }
    }

    const updatedBills = await zite.waterReadings.findAll({ filters: { meterNumber }, limit: 200 });
    const billBalance = Math.round(updatedBills.records.reduce((sum, bill) =>
      sum + Math.max(0, Number(bill.amountDue ?? 0) - Number(bill.amountPaid ?? 0)), 0) * 100) / 100;

    await zite.payments.update({
      id: payment.id,
      record: { status: 'Confirmed', notes: `Paystack ref: ${input.reference}. Payment verified and allocated.` },
    });

    const phone = String(customer.phoneNumber ?? '').trim();
    if (phone.length >= 9) {
      await sendSms(phone, `${String(customer.fullName ?? 'Customer')}, your WATSAN payment of GHS ${amountGHS.toFixed(2)} has been confirmed. Receipt ${receiptNumber}. Outstanding balance: GHS ${billBalance.toFixed(2)}. Thank you, WATSAN.`);
    }

    return { verified: true, status: 'success', amount: amountGHS, receiptNumber, billBalance };
  },
});
