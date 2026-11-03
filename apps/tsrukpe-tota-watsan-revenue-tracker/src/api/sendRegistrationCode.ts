import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms, OTP_SENDER_ID } from '../utils/sms';

export default createEndpoint({
  description: "Send a 6-digit registration code to the admin's phone to confirm a new customer",
  inputSchema: z.object({
    phoneNumber: z.string(),
    customerName: z.string(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    error: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const phone = input.phoneNumber.trim();

    const code = String(Math.floor(100000 + Math.random() * 900000));
    await zite.smsVerificationCodes.create({
      record: {
        phoneNumber: phone,
        code,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        verified: false,
      },
    });

    const message =
      `WATSAN Registration OTP: ${code} is the code to confirm registration payment for ${input.customerName}${phone.startsWith('REG::') ? '' : ` (${phone})`}. ` +
      `Valid for 10 minutes. Do NOT share this code.`;
    const result = await sendSms('+233591189163', message, OTP_SENDER_ID);
    if (!result.sent) return { success: false, error: result.error ?? 'Failed to send code.' };
    return { success: true };
  },
});
