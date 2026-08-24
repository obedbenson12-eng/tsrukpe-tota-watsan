import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Verify a 6-digit SMS code for password reset',
  inputSchema: z.object({
    phoneNumber: z.string(),
    code: z.string(),
  }),
  outputSchema: z.object({
    valid: z.boolean(),
    error: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const { records } = await zite.smsVerificationCodes.findAll({
      filters: { phoneNumber: input.phoneNumber, code: input.code, verified: false },
      limit: 5,
    });

    const validCode = records.find((r) => {
      if (!r.expiresAt) return false;
      return new Date(r.expiresAt) > new Date();
    });

    if (!validCode) {
      return { valid: false, error: 'Invalid or expired code. Please request a new one.' };
    }

    // Mark as verified
    await zite.smsVerificationCodes.update({
      id: validCode.id,
      record: { verified: true },
    });

    return { valid: true };
  },
});
