import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms, OTP_SENDER_ID } from '../utils/sms';

export default createEndpoint({
  description: "Send a 6-digit registration code to a new customer's phone",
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
    if (phone.replace(/\D/g, '').length < 9) {
      return { success: false, error: 'Enter a valid phone number first.' };
    }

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
      `WATSAN Registration: ${code} is the code to confirm registration of ${input.customerName}. ` +
      `Give this code to the WATSAN staff. Valid for 10 minutes.`;
    const result = await sendSms(phone, message, OTP_SENDER_ID);
    if (!result.sent) return { success: false, error: result.error ?? 'Failed to send code.' };
    return { success: true };
  },
});
