import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export default createEndpoint({
  description: 'Revoke a WATSAN customer portal session.',
  inputSchema: z.object({
    meterNumber: z.string().trim().min(1).max(80),
    sessionToken: z.string().regex(/^[a-f0-9]{64}$/i),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input }) => {
    const tokenHash = await hashSessionToken(input.sessionToken);
    const sessions = await zite.smsVerificationCodes.findAll({
      filters: { meterNumber: input.meterNumber.trim(), verified: true, recordType: 'Session' },
      limit: 100,
    });
    const session = sessions.records.find((record) => record.code === tokenHash);
    if (session) {
      await zite.smsVerificationCodes.update({
        id: session.id,
        record: { verified: false },
      });
    }
    return { success: true };
  },
});
