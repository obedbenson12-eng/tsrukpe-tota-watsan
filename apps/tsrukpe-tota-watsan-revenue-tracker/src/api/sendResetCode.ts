import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms, OTP_SENDER_ID } from '../utils/sms';

export default createEndpoint({
  description: 'Send a 6-digit SMS verification code for password reset',
  inputSchema: z.object({
    username: z.string(),
    phoneNumber: z.string(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    error: z.string().optional(),
    maskedPhone: z.string().optional(),
  }),
  execute: async ({ input }) => {
    // Verify username exists
    const staff = await zite.staffCredentials.findOne({
      filters: { username: input.username },
    });

    if (!staff) {
      return { success: false, error: 'Username not found.' };
    }

    // Verify phone number matches the one on record
    const staffPhone = (staff.phoneNumber ?? '').replace(/\s+/g, '').replace(/^(\+233|233)/, '0');
    const inputPhone = input.phoneNumber.replace(/\s+/g, '').replace(/^(\+233|233)/, '0');

    if (!staffPhone || staffPhone.length < 9) {
      // Staff has no phone number registered — allow any phone for first-time setup
    } else if (staffPhone !== inputPhone) {
      return { success: false, error: 'Phone number does not match the one registered with this account.' };
    }

    // Generate 6-digit code
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store code
    await zite.smsVerificationCodes.create({
      record: {
        phoneNumber: input.phoneNumber,
        code,
        expiresAt: expiresAt.toISOString(),
        verified: false,
      },
    });

    // If staff had no phone, save it now
    if (!staffPhone || staffPhone.length < 9) {
      await zite.staffCredentials.update({
        id: staff.id,
        record: { phoneNumber: input.phoneNumber },
      });
    }

    // Send SMS
    const message = `WATSAN Password Reset: Your verification code is ${code}. It expires in 10 minutes. Do not share this code.`;
    const result = await sendSms(input.phoneNumber, message, OTP_SENDER_ID);

    if (!result.sent) {
      return { success: false, error: 'Failed to send SMS. Please try again.' };
    }

    // Mask phone for display
    const digits = input.phoneNumber.replace(/\D/g, '');
    const masked = digits.slice(0, 3) + '****' + digits.slice(-3);

    return { success: true, maskedPhone: masked };
  },
});
