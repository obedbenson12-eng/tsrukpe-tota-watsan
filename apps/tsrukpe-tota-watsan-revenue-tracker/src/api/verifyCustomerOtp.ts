import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

async function hashOtp(meterNumber: string, code: string): Promise<string> {
  const secret = process.env.ZITE_CUSTOMER_OTP_SECRET || process.env.ZITE_MNOTIFY_API_KEY;
  if (!secret) throw new Error('OTP signing secret is not configured.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${meterNumber.trim().toUpperCase()}:${code}`));
  return Array.from(new Uint8Array(signature)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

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
  description: 'Verify the initial customer-selected phone OTP, activate the meter account, discard the phone number, and issue a portal session.',
  inputSchema: z.object({ meterNumber: z.string().trim().min(1).max(80), code: z.string().regex(/^\d{6}$/) }),
  outputSchema: z.object({
    valid: z.boolean(), message: z.string(), sessionToken: z.string().optional(), expiresAt: z.string().optional(),
    customer: z.object({ fullName: z.string(), meterNumber: z.string() }).optional(),
  }),
  execute: async ({ input }) => {
    const meterNumber = input.meterNumber.trim();
    const customers = await zite.customers.findAll({ filters: { meterNumber }, limit: 2 });
    if (customers.records.length !== 1 || String(customers.records[0].status ?? '').toLowerCase() !== 'active') {
      return { valid: false, message: 'Invalid or expired activation code.' };
    }
    const customer = customers.records[0];
    const activation = await zite.customerPortalActivations.findAll({ filters: { meterNumber, activated: true }, limit: 1 });
    if (activation.records.length) return { valid: false, message: 'This account has already been activated. Enter your meter number to access it.' };

    const now = Date.now();
    const { records } = await zite.smsVerificationCodes.findAll({ filters: { meterNumber, verified: false, recordType: 'OTP' }, limit: 50 });
    const currentCode = records.filter((record) => record.expiresAt && new Date(record.expiresAt).getTime() > now)
      .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime())[0];
    if (!currentCode || Number(currentCode.attempts ?? 0) >= 5) return { valid: false, message: 'Invalid or expired code. Request a new code if needed.' };

    if (currentCode.code !== await hashOtp(meterNumber, input.code)) {
      await zite.smsVerificationCodes.update({ id: currentCode.id, record: { attempts: Number(currentCode.attempts ?? 0) + 1 } });
      return { valid: false, message: 'Invalid or expired activation code.' };
    }

    // Persist activation by meter number only. The phone number used for this OTP is erased.
    await zite.customerPortalActivations.bulkCreate({ records: [{ meterNumber, activated: true }], matchOn: ['meterNumber'] });
    await zite.smsVerificationCodes.update({ id: currentCode.id, record: { verified: true, phoneNumber: '', code: '' } });

    const sessionToken = createSessionToken();
    const expiresAt = new Date(now + 12 * 60 * 60 * 1000).toISOString();
    await zite.smsVerificationCodes.create({ record: {
      phoneNumber: '',
      meterNumber,
      code: await hashSessionToken(sessionToken),
      expiresAt,
      verified: true,
      attempts: 0,
      recordType: 'Session',
    }});

    return { valid: true, message: 'Your WATSAN account is activated.', sessionToken, expiresAt, customer: {
      fullName: String(customer.fullName ?? ''), meterNumber: String(customer.meterNumber ?? meterNumber),
    }};
  },
});
