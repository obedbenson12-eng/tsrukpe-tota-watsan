import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';

const DEMO_METER = 'DEMO-001';

export default createEndpoint({
  description: 'Verify Paystack TEST transactions for DEMO-001 only. Successful demo payments are never written to the live WATSAN ledger.',
  inputSchema: z.object({
    meterNumber: z.string().trim().min(1).max(80),
    reference: z.string().min(8).max(120),
  }),
  outputSchema: z.object({
    verified: z.boolean(),
    status: z.string(),
    amount: z.number().optional(),
    receiptNumber: z.string().optional(),
  }),
  execute: async ({ input }) => {
    if (input.meterNumber.trim().toUpperCase() !== DEMO_METER || !input.reference.startsWith('WATSAN-DEMO-')) {
      return { verified: false, status: 'demo_payment_mismatch' };
    }
    const secret = process.env.ZITE_PAYSTACK_TEST_SECRET_KEY;
    if (!secret || !secret.startsWith('sk_test_')) {
      return { verified: false, status: 'test_mode_not_configured' };
    }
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
        reference?: string;
        metadata?: Record<string, unknown>;
      };
    };
    const tx = payload.data;
    if (!response.ok || !payload.status || !tx) return { verified: false, status: 'verification_failed' };
    if (tx.status !== 'success') return { verified: false, status: tx.status ?? 'not_successful' };
    const metadata = tx.metadata ?? {};
    if (
      tx.reference !== input.reference ||
      tx.currency !== 'GHS' ||
      !Number.isFinite(tx.amount) ||
      Number(tx.amount) <= 0 ||
      Number(tx.amount) > 2700 ||
      metadata.source !== 'watsan_demo_portal' ||
      metadata.demoMode !== true ||
      metadata.meterNumber !== DEMO_METER ||
      metadata.paymentType !== 'Demo Water Bill'
    ) {
      return { verified: false, status: 'transaction_details_invalid' };
    }
    const amount = Math.round((Number(tx.amount) / 100) * 100) / 100;
    return {
      verified: true,
      status: 'success',
      amount,
      receiptNumber: `DEMO-${input.reference.slice(-12).toUpperCase()}`,
    };
  },
});
