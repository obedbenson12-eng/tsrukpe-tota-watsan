import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';

// Simple in-memory OTP store (survives within a single worker lifecycle)
// Each OTP expires after 10 minutes
const otpStore = new Map<string, { code: string; expiresAt: number }>();

const ADMIN_PHONE = '+233593238218';

export default createEndpoint({
  description: 'Send OTP to admin phone for reconnection payment verification',
  inputSchema: z.object({
    customerName: z.string(),
    amount: z.number(),
    action: z.enum(['send', 'verify']),
    otpCode: z.string().optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
  }),
  execute: async ({ input }) => {
    const key = input.customerName.trim().toLowerCase();

    if (input.action === 'send') {
      // Generate a 6-digit OTP
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

      otpStore.set(key, { code, expiresAt });

      // Clean up expired entries
      for (const [k, v] of otpStore) {
        if (v.expiresAt < Date.now()) otpStore.delete(k);
      }

      const smsMessage =
        `WATSAN OTP Verification: ${code} is your one-time code to confirm reconnection payment of GHC ${input.amount.toFixed(2)} for ${input.customerName}. Valid for 10 minutes. Do NOT share this code.`;

      const result = await sendSms(ADMIN_PHONE, smsMessage);

      if (result.sent) {
        return { success: true, message: 'OTP sent to admin for verification.' };
      }
      return { success: false, message: result.error ?? 'Failed to send OTP. Please try again.' };
    }

    // Verify
    if (input.action === 'verify') {
      const stored = otpStore.get(key);
      if (!stored) {
        return { success: false, message: 'No OTP found. Please request a new code.' };
      }
      if (stored.expiresAt < Date.now()) {
        otpStore.delete(key);
        return { success: false, message: 'OTP has expired. Please request a new code.' };
      }
      if (stored.code !== input.otpCode?.trim()) {
        return { success: false, message: 'Invalid OTP code. Please try again.' };
      }

      // OTP verified — remove it so it can't be reused
      otpStore.delete(key);
      return { success: true, message: 'OTP verified successfully.' };
    }

    return { success: false, message: 'Invalid action.' };
  },
});
