import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function createSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export default createEndpoint({
  description: 'Check activation and issue a customer portal session using the meter number for previously activated accounts.',
  inputSchema: z.object({ meterNumber: z.string().trim().min(1).max(80) }),
  outputSchema: z.object({
    activated: z.boolean(), message: z.string(),
    sessionToken: z.string().optional(), expiresAt: z.string().optional(),
    customer: z.object({ fullName: z.string(), meterNumber: z.string() }).optional(),
  }),
  execute: async ({ input }) => {
    const meterNumber = input.meterNumber.trim();
    const customers = await zite.customers.findAll({ filters: { meterNumber }, limit: 2 });
    if (customers.records.length !== 1 || String(customers.records[0].status ?? '').toLowerCase() !== 'active') {
      return { activated: false, message: 'We could not find an active account for that meter number. Please check it or contact WATSAN.' };
    }
    const customer = customers.records[0];
    const activations = await zite.customerPortalActivations.findAll({ filters: { meterNumber, activated: true }, limit: 1 });
    if (!activations.records.length) return { activated: false, message: 'This meter has not been activated yet.' };

    const sessionToken = createSessionToken();
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
    await zite.smsVerificationCodes.create({ record: {
      phoneNumber: '', meterNumber, code: await hashSessionToken(sessionToken), expiresAt,
      verified: true, attempts: 0, recordType: 'Session',
    }});
    return { activated: true, message: 'Account access granted.', sessionToken, expiresAt, customer: {
      fullName: String(customer.fullName ?? ''), meterNumber: String(customer.meterNumber ?? meterNumber),
    }};
  },
});
