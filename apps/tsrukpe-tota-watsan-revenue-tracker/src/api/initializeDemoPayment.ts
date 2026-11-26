import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';

const DEMO_METER = 'DEMO-001';
const DEMO_BALANCE_GHS = 27;
const CUSTOMER_PORTAL_URL = 'https://obedbenson12-eng.github.io/obedbenson12-eng/';

export default createEndpoint({
  description: 'Initialize a Paystack TEST transaction for the WATSAN demo account only. This endpoint never uses the live key or writes customer records.',
  inputSchema: z.object({
    meterNumber: z.string().trim().min(1).max(80),
    amount: z.number().positive().max(DEMO_BALANCE_GHS),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    authorizationUrl: z.string().optional(),
    reference: z.string().optional(),
    error: z.string().optional(),
  }),
  execute: async ({ input }) => {
    if (input.meterNumber.trim().toUpperCase() !== DEMO_METER) {
      return { success: false, error: 'Demo payments are only available for DEMO-001.' };
    }
    const secret = process.env.ZITE_PAYSTACK_TEST_SECRET_KEY;
    if (!secret || !secret.startsWith('sk_test_')) {
      return { success: false, error: 'Paystack Test Mode is not configured correctly.' };
    }
    const reference = `WATSAN-DEMO-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: Math.round(input.amount * 100),
        email: 'demo@tsrukpetota-watsan.com',
        reference,
        currency: 'GHS',
        callback_url: CUSTOMER_PORTAL_URL,
        metadata: {
          source: 'watsan_demo_portal',
          demoMode: true,
          meterNumber: DEMO_METER,
          paymentType: 'Demo Water Bill',
        },
      }),
    });
    const payload = await response.json() as {
      status?: boolean;
      message?: string;
      data?: { authorization_url?: string; reference?: string };
    };
    if (!response.ok || !payload.status || !payload.data?.authorization_url || !payload.data.reference) {
      return { success: false, error: payload.message ?? 'Paystack could not initialize this test payment.' };
    }
    return { success: true, authorizationUrl: payload.data.authorization_url, reference: payload.data.reference };
  },
});
