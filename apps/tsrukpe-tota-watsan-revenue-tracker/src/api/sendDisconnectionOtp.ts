import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms, OTP_SENDER_ID } from '../utils/sms';

const ADMIN_PHONE = '+233591189163';
const OTP_TABLE_KEY_PREFIX = 'OTP::';

export default createEndpoint({
  description: 'Send or verify OTP for reconnection payment verification',
  inputSchema: z.object({
    customerName: z.string(),
    amount: z.number(),
    action: z.enum(['send', 'verify']),
    otpCode: z.string().optional(),
    purpose: z.enum(['reconnection', 'registration']).optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
  }),
  execute: async ({ input }) => {
    const customerKey = input.customerName.trim().toLowerCase();

    if (input.action === 'send') {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

      // Store OTP in database via a payment record with special marker
      // Clean up any previous OTP records for this customer
      const { records: oldOtps } = await zite.payments.findAll({
        filters: { fullName: `${OTP_TABLE_KEY_PREFIX}${customerKey}`, paymentType: 'OTP' },
        limit: 10,
      });
      for (const old of oldOtps) {
        await zite.payments.delete({ id: old.id });
      }

      // Create new OTP record
      await zite.payments.create({
        record: {
          fullName: `${OTP_TABLE_KEY_PREFIX}${customerKey}`,
          paymentType: 'OTP',
          notes: JSON.stringify({ code, expiresAt }),
          amountPaid: input.amount,
          paymentDate: new Date().toISOString().slice(0, 10),
          status: 'Pending',
          paymentMethod: 'OTP',
          receiptNumber: `OTP-${Date.now()}`,
          paymentTimestamp: new Date().toISOString(),
        },
      });

      const smsMessage =
        `WATSAN OTP Verification: ${code} is your one-time code to confirm ${input.purpose === 'registration' ? 'registration fee' : 'reconnection'} payment of GHC ${input.amount.toFixed(2)} for ${input.customerName}. Valid for 10 minutes. Do NOT share this code.`;

      const result = await sendSms(ADMIN_PHONE, smsMessage, OTP_SENDER_ID);

      if (result.sent) {
        return { success: true, message: 'OTP sent to admin for verification.' };
      }
      return { success: false, message: result.error ?? 'Failed to send OTP. Please try again.' };
    }

    // Verify
    if (input.action === 'verify') {
      const { records } = await zite.payments.findAll({
        filters: { fullName: `${OTP_TABLE_KEY_PREFIX}${customerKey}`, paymentType: 'OTP' },
        limit: 1,
      });

      const otpRecord = records[0];
      if (!otpRecord || !otpRecord.notes) {
        return { success: false, message: 'No OTP found. Please request a new code.' };
      }

      let stored: { code: string; expiresAt: string };
      try {
        stored = JSON.parse(otpRecord.notes);
      } catch {
        return { success: false, message: 'Invalid OTP data. Please request a new code.' };
      }

      if (new Date(stored.expiresAt).getTime() < Date.now()) {
        await zite.payments.delete({ id: otpRecord.id });
        return { success: false, message: 'OTP has expired. Please request a new code.' };
      }

      if (stored.code !== input.otpCode?.trim()) {
        return { success: false, message: 'Invalid OTP code. Please try again.' };
      }

      // OTP verified — delete the record
      await zite.payments.delete({ id: otpRecord.id });
      return { success: true, message: 'OTP verified successfully.' };
    }

    return { success: false, message: 'Invalid action.' };
  },
});
