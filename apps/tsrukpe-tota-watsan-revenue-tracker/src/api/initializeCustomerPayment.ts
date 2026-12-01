import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export default createEndpoint({
  description: 'Initialize a customer-portal water-bill payment after validating the meter session and outstanding balance.',
  inputSchema: z.object({
    meterNumber: z.string().trim().min(1).max(80),
    sessionToken: z.string().regex(/^[a-f0-9]{64}$/i),
    amount: z.number().positive().max(100000),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    authorizationUrl: z.string().optional(),
    reference: z.string().optional(),
    error: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const meterNumber = input.meterNumber.trim();
    const customers = await zite.customers.findAll({ filters: { meterNumber }, limit: 2 });
    if (customers.records.length !== 1) return { success: false, error: 'Customer account not found.' };
    const customer = customers.records[0];

    const tokenHash = await hashSessionToken(input.sessionToken);
    const sessions = await zite.smsVerificationCodes.findAll({
      filters: { meterNumber, verified: true, recordType: 'Session' },
      limit: 100,
    });
    const sessionValid = sessions.records.some((record) =>
      record.code === tokenHash && record.expiresAt && new Date(record.expiresAt).getTime() > Date.now()
    );
    if (!sessionValid) return { success: false, error: 'Your session has expired. Verify your meter number again.' };

    const { records: bills } = await zite.waterReadings.findAll({ filters: { meterNumber }, limit: 200 });
    const openBills = bills.filter((bill) => bill.billStatus === 'Unpaid' || bill.billStatus === 'Partial');
    const outstanding = Math.round(openBills.reduce((sum, bill) =>
      sum + Math.max(0, Number(bill.amountDue ?? 0) - Number(bill.amountPaid ?? 0)), 0) * 100) / 100;
    if (outstanding <= 0) return { success: false, error: 'There is no outstanding water bill on this account.' };
    if (input.amount > outstanding + 0.001) {
      return { success: false, error: `Amount exceeds your outstanding balance of GHS ${outstanding.toFixed(2)}.` };
    }

    const secret = process.env.ZITE_PAYSTACK_SECRET_KEY;
    if (!secret) return { success: false, error: 'Online payments are not configured. Please contact WATSAN.' };
    const reference = `WATSAN-CUST-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    const email = String(customer.email ?? '').trim();
    const paystackEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ? email
      : `meter-${meterNumber.toLowerCase().replace(/[^a-z0-9]/g, '')}@customer.ts rukpetota-watsan.com`.replace(' ', '');

    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: Math.round(input.amount * 100),
        email: paystackEmail,
        reference,
        currency: 'GHS',
        // Keep the amount denominated in Ghana cedis while allowing cardholders
        // abroad to pay with eligible Visa/Mastercard cards. International card
        // acceptance must also be enabled for the WATSAN merchant in Paystack.
        channels: ['card', 'mobile_money'],
        // Return the customer to the Bolt demo/customer portal with Paystack's reference
        // so the portal can verify the transaction and refresh the customer's bill.
        callback_url: 'https://obedbenson12-eng.github.io/obedbenson12-eng/',
        metadata: {
          source: 'watsan_customer_portal',
          meterNumber,
          customerRecordId: customer.id,
          customerName: String(customer.fullName ?? ''),
          paymentType: 'Monthly Water Bill',
          expectedAmountMinor: Math.round(input.amount * 100),
        },
      }),
    });
    const payload = await response.json() as {
      status?: boolean;
      message?: string;
      data?: { authorization_url?: string; reference?: string };
    };
    if (!response.ok || !payload.status || !payload.data?.authorization_url || !payload.data.reference) {
      return { success: false, error: payload.message ?? 'Paystack could not initialize this payment.' };
    }
    return { success: true, authorizationUrl: payload.data.authorization_url, reference: payload.data.reference };
  },
});
