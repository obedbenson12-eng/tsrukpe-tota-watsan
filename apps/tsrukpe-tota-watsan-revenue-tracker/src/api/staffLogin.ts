import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

const EXPIRY_DAYS = 90;

/** Simple hash — not cryptographic but sufficient for this internal app */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return 'h_' + Math.abs(hash).toString(36);
}

export default createEndpoint({
  description: 'Authenticate staff login with password expiry check',
  inputSchema: z.object({
    username: z.string(),
    password: z.string(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    expired: z.boolean(),
    staffName: z.string().optional(),
    daysUntilExpiry: z.number().optional(),
    error: z.string().optional(),
  }),
  execute: async ({ input }) => {
    // Find staff credential
    let staff = await zite.staffCredentials.findOne({
      filters: { username: input.username },
    });

    // Auto-seed the original hardcoded account if no staff exist yet
    if (!staff) {
      const { records } = await zite.staffCredentials.findAll({ limit: 1 });
      if (records.length === 0 && input.username === 'totawatsan' && input.password === 'Ernestanku') {
        // First-time migration: create the default staff record
        const now = new Date();
        const expiry = new Date(now.getTime() + EXPIRY_DAYS * 24 * 60 * 60 * 1000);
        staff = await zite.staffCredentials.create({
          record: {
            username: 'totawatsan',
            passwordHash: simpleHash('Ernestanku'),
            phoneNumber: '',
            staffName: 'Admin',
            isActive: true,
          },
        });
        // Create password metadata
        await zite.passwordMetadata.create({
          record: {
            userEmail: 'totawatsan',
            lastChanged: now.toISOString(),
            expiryDate: expiry.toISOString(),
            warningSent: false,
          },
        });
      }
    }

    if (!staff) {
      return { success: false, expired: false, error: 'Invalid username or password.' };
    }

    if (!staff.isActive) {
      return { success: false, expired: false, error: 'Account is disabled.' };
    }

    // Check password
    const passwordHash = simpleHash(input.password);
    if (staff.passwordHash !== passwordHash) {
      return { success: false, expired: false, error: 'Invalid username or password.' };
    }

    // Check expiry
    const meta = await zite.passwordMetadata.findOne({
      filters: { userEmail: input.username },
    });

    if (!meta) {
      // No metadata — create it now (password set "today")
      const now = new Date();
      const expiry = new Date(now.getTime() + EXPIRY_DAYS * 24 * 60 * 60 * 1000);
      await zite.passwordMetadata.create({
        record: {
          userEmail: input.username,
          lastChanged: now.toISOString(),
          expiryDate: expiry.toISOString(),
          warningSent: false,
        },
      });
      return { success: true, expired: false, staffName: staff.staffName ?? '', daysUntilExpiry: EXPIRY_DAYS };
    }

    const expiryDate = meta.expiryDate ? new Date(meta.expiryDate) : null;
    const now = new Date();

    if (expiryDate && now >= expiryDate) {
      return { success: false, expired: true, staffName: staff.staffName ?? '', error: 'Your password has expired. Please reset it to continue.' };
    }

    const daysUntilExpiry = expiryDate
      ? Math.ceil((expiryDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
      : EXPIRY_DAYS;

    return { success: true, expired: false, staffName: staff.staffName ?? '', daysUntilExpiry };
  },
});
