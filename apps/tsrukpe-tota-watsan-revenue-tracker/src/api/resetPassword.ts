import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

const EXPIRY_DAYS = 90;

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return 'h_' + Math.abs(hash).toString(36);
}

export default createEndpoint({
  description: 'Reset staff password after SMS verification, resets the 90-day expiry timer',
  inputSchema: z.object({
    username: z.string(),
    phoneNumber: z.string(),
    newPassword: z.string().min(6),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    error: z.string().optional(),
  }),
  execute: async ({ input }) => {
    // Verify there's a recently verified code for this phone
    const { records } = await zite.smsVerificationCodes.findAll({
      filters: { phoneNumber: input.phoneNumber, verified: true },
      limit: 10,
    });

    const recentVerified = records.find((r) => {
      if (!r.expiresAt) return false;
      // Code was verified and was created within the last 15 minutes
      const expiresAt = new Date(r.expiresAt);
      const createdApprox = new Date(expiresAt.getTime() - 10 * 60 * 1000);
      const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);
      return createdApprox > fifteenMinAgo;
    });

    if (!recentVerified) {
      return { success: false, error: 'No verified code found. Please verify your phone number first.' };
    }

    // Find staff
    const staff = await zite.staffCredentials.findOne({
      filters: { username: input.username },
    });

    if (!staff) {
      return { success: false, error: 'Username not found.' };
    }

    // Update password
    const newHash = simpleHash(input.newPassword);
    await zite.staffCredentials.update({
      id: staff.id,
      record: { passwordHash: newHash },
    });

    // Update expiry metadata
    const now = new Date();
    const newExpiry = new Date(now.getTime() + EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    const meta = await zite.passwordMetadata.findOne({
      filters: { userEmail: input.username },
    });

    if (meta) {
      await zite.passwordMetadata.update({
        id: meta.id,
        record: {
          lastChanged: now.toISOString(),
          expiryDate: newExpiry.toISOString(),
          warningSent: false,
        },
      });
    } else {
      await zite.passwordMetadata.create({
        record: {
          userEmail: input.username,
          lastChanged: now.toISOString(),
          expiryDate: newExpiry.toISOString(),
          warningSent: false,
        },
      });
    }

    // Clean up used verification codes
    for (const code of records) {
      await zite.smsVerificationCodes.delete({ id: code.id });
    }

    return { success: true };
  },
});
