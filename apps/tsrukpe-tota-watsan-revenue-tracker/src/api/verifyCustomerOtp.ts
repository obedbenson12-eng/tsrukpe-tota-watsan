import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

async function hashCode(meterNumber: string, code: string): Promise<string> {
  const value = `${meterNumber.trim().toUpperCase()}:${code}`;
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export default createEndpoint({
  description: 'Verify a WATSAN customer account using the one-time code sent to the phone number registered to the meter.',
  inputSchema: z.object({
    meterNumber: z.string().trim().min(1),
    code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
  }),
  outputSchema: z.object({
    valid: z.boolean(),
    message: z.string(),
  }),
  execute: async ({ input }) => {
    const customer = await zite.customers.findOne({
      filters: { meterNumber: input.meterNumber.trim() },
    });

    if (!customer || !customer.phoneNumber) {
      return { valid: false, message: 'Invalid or expired verification code.' };
    }

    const phoneNumber = String(customer.phoneNumber).trim();
    const now = Date.now();
    const { records } = await zite.smsVerificationCodes.findAll({
      filters: {
        phoneNumber,
        meterNumber: input.meterNumber.trim(),
        verified: false,
      },
      limit: 50,
    });

    const activeCodes = records
      .filter((record) => record.expiresAt && new Date(record.expiresAt).getTime() > now)
      .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime());

    const currentCode = activeCodes[0];

    if (!currentCode || Number(currentCode.attempts ?? 0) >= 5) {
      return { valid: false, message: 'Invalid or expired verification code. Request a new code if needed.' };
    }

    const codeHash = await hashCode(input.meterNumber, input.code);

    if (currentCode.code !== codeHash) {
      await zite.smsVerificationCodes.update({
        id: currentCode.id,
        record: { attempts: Number(currentCode.attempts ?? 0) + 1 },
      });
      return { valid: false, message: 'Invalid or expired verification code.' };
    }

    await zite.smsVerificationCodes.update({
      id: currentCode.id,
      record: { verified: true },
    });

    return { valid: true, message: 'Your phone number has been verified successfully.' };
  },
});
