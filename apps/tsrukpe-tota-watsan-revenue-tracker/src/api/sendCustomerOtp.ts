import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms, OTP_SENDER_ID } from '../utils/sms';

async function hashOtp(meterNumber: string, code: string): Promise<string> {
  const secret = process.env.ZITE_CUSTOMER_OTP_SECRET || process.env.ZITE_MNOTIFY_API_KEY;
  if (!secret) throw new Error('OTP signing secret is not configured.');
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${meterNumber.trim().toUpperCase()}:${code}`),
  );
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function normalizePhone(phone: string): string {
  let digits = phone.replace(/\\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) digits = `233${digits.slice(1)}`;
  return digits;
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length < 7 ? 'your registered phone' : `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

export default createEndpoint({
  description: 'Verify the phone number entered by a WATSAN customer against the number registered to their meter, then send a one-time code.',
  inputSchema: z.object({ meterNumber: z.string().trim().min(1).max(80), phoneNumber: z.string().trim().min(7).max(25) }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
    maskedPhone: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const meterNumber = input.meterNumber.trim();
    const enteredPhone = input.phoneNumber.trim();
    const matches = await zite.customers.findAll({ filters: { meterNumber }, limit: 2 });
    if (matches.records.length !== 1 || !matches.records[0].phoneNumber) {
      return {
        success: false,
        message: 'We could not send a code. Please check your meter number or contact the WATSAN office.',
      };
    }

    const customer = matches.records[0];
    const phoneNumber = String(customer.phoneNumber).trim();
    if (normalizePhone(enteredPhone) !== normalizePhone(phoneNumber)) {
      return { success: false, message: 'The phone number does not match the number registered with this meter. Please contact the WATSAN office to update your contact details.' };
    }
    const recentCodes = await zite.smsVerificationCodes.findAll({
      filters: { phoneNumber, meterNumber, recordType: 'OTP' },
      limit: 50,
    });
    const recentlySent = recentCodes.records.some((record) => {
      if (!record.createdAt) return false;
      const age = Date.now() - new Date(record.createdAt).getTime();
      return age >= 0 && age < 60 * 1000;
    });
    if (recentlySent) {
      return { success: false, message: 'Please wait one minute before requesting another code.' };
    }

    const random = new Uint32Array(1);
    crypto.getRandomValues(random);
    const code = String(100000 + (random[0] % 900000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    const otpRecord = await zite.smsVerificationCodes.create({
      record: {
        phoneNumber,
        meterNumber,
        code: await hashOtp(meterNumber, code),
        expiresAt,
        verified: false,
        attempts: 0,
        recordType: 'OTP',
      },
    });

    const sms = await sendSms(
      phoneNumber,
      `WATSAN account verification: Your code is ${code}. It expires in 5 minutes. Do not share it with anyone.`,
      OTP_SENDER_ID,
    );
    if (!sms.sent) {
      await zite.smsVerificationCodes.update({ id: otpRecord.id, record: { verified: true } });
      return { success: false, message: 'We could not send the verification code. Please try again later.' };
    }

    return {
      success: true,
      message: 'Verification code sent to your registered phone number.',
      maskedPhone: maskPhone(phoneNumber),
    };
  },
});
