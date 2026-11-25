import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms, OTP_SENDER_ID } from '../utils/sms';

async function hashCode(meterNumber: string, code: string): Promise<string> {
  const value = `${meterNumber.trim().toUpperCase()}:${code}`;
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length < 7 ? 'your registered phone' : `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

export default createEndpoint({
  description: 'Send a one-time account verification code to the phone number registered to a WATSAN customer meter.',
  inputSchema: z.object({
    meterNumber: z.string().trim().min(1),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
    maskedPhone: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const meterNumber = input.meterNumber.trim();
    const customer = await zite.customers.findOne({
      filters: { meterNumber },
    });

    if (!customer || !customer.phoneNumber) {
      return {
        success: false,
        message: 'We could not send a code. Please check your meter number or contact the WATSAN office.',
      };
    }

    const phoneNumber = String(customer.phoneNumber).trim();
    const recentCodes = await zite.smsVerificationCodes.findAll({
      filters: { phoneNumber, meterNumber },
      limit: 50,
    });
    const recentlySent = recentCodes.records.some((record) => {
      if (!record.createdAt) return false;
      return Date.now() - new Date(record.createdAt).getTime() < 60 * 1000;
    });

    if (recentlySent) {
      return {
        success: false,
        message: 'Please wait one minute before requesting another code.',
      };
    }

    const random = new Uint32Array(1);
    crypto.getRandomValues(random);
    const code = String(100000 + (random[0] % 900000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    const codeHash = await hashCode(meterNumber, code);

    const otpRecord = await zite.smsVerificationCodes.create({
      record: {
        phoneNumber,
        meterNumber,
        code: codeHash,
        expiresAt,
        verified: false,
        attempts: 0,
      },
    });

    const sms = await sendSms(
      phoneNumber,
      `WATSAN account verification: Your code is ${code}. It expires in 5 minutes. Do not share it with anyone.`,
      OTP_SENDER_ID,
    );

    if (!sms.sent) {
      await zite.smsVerificationCodes.update({
        id: otpRecord.id,
        record: { verified: true },
      });
      return {
        success: false,
        message: 'We could not send the verification code. Please try again later.',
      };
    }

    return {
      success: true,
      message: 'Verification code sent to your registered phone number.',
      maskedPhone: maskPhone(phoneNumber),
    };
  },
});
