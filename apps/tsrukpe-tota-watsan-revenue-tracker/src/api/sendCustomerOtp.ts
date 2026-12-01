import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms, OTP_SENDER_ID } from '../utils/sms';

async function hashOtp(meterNumber: string, code: string): Promise<string> {
  const secret = process.env.ZITE_CUSTOMER_OTP_SECRET || process.env.ZITE_MNOTIFY_API_KEY;
  if (!secret) throw new Error('OTP signing secret is not configured.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${meterNumber.trim().toUpperCase()}:${code}`));
  return Array.from(new Uint8Array(signature)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function normalizeGhanaPhone(value: string): string | null {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('233') && digits.length === 12) digits = `0${digits.slice(3)}`;
  if (digits.length === 9) digits = `0${digits}`;
  if (!/^0\d{9}$/.test(digits)) return null;

  // Ghana mobile prefixes. 025 is limited to the 0256/0257 ranges.
  const prefix = digits.slice(0, 3);
  const validPrefix = ['020', '023', '024', '026', '027', '028', '050', '053', '054', '055', '056', '057', '058', '059'].includes(prefix)
    || digits.startsWith('0256')
    || digits.startsWith('0257');
  return validPrefix ? digits : null;
}

export default createEndpoint({
  description: 'Send a customer portal OTP to the valid Ghana mobile number entered by the customer after confirming the meter number identifies one WATSAN customer record.',
  inputSchema: z.object({ meterNumber: z.string().trim().min(1).max(80), phoneNumber: z.string().trim().min(9).max(20) }),
  outputSchema: z.object({ success: z.boolean(), message: z.string(), maskedPhone: z.string().optional() }),
  execute: async ({ input }) => {
    const meterNumber = input.meterNumber.trim().toUpperCase();
    const customerResult = await zite.customers.findAll({ filters: { meterNumber }, limit: 2 });
    if (customerResult.records.length !== 1) {
      return { success: false, message: customerResult.records.length > 1
        ? 'This meter number has duplicate customer records. Please contact WATSAN to verify the account.'
        : 'We could not find a customer account for that meter number. Please check it or contact WATSAN.' };
    }

    const customer = customerResult.records[0];
    const phoneNumber = normalizeGhanaPhone(input.phoneNumber);
    const registeredPhone = normalizeGhanaPhone(String(customer.phoneNumber ?? ''));
    if (!registeredPhone) {
      return { success: false, message: 'There is no valid mobile number registered for this account. Please contact WATSAN to update your customer record before activation.' };
    }
    if (!phoneNumber || phoneNumber !== registeredPhone) {
      return { success: false, message: 'Enter the mobile number registered with WATSAN for this meter. Contact the office if it needs updating.' };
    }

    const recent = await zite.smsVerificationCodes.findAll({ filters: { meterNumber, recordType: 'OTP' }, limit: 50 });
    const now = Date.now();
    const recentlySent = recent.records.some((record) =>
      record.verified === false &&
      record.expiresAt &&
      new Date(record.expiresAt).getTime() > now &&
      record.createdAt &&
      now - new Date(record.createdAt).getTime() >= 0 &&
      now - new Date(record.createdAt).getTime() < 60_000
    );
    if (recentlySent) return { success: false, message: 'Please wait one minute before requesting another code.' };

    for (const old of recent.records.filter((record) => record.verified === false)) {
      await zite.smsVerificationCodes.update({ id: old.id, record: { verified: true, phoneNumber: '', code: '' } });
    }

    const random = new Uint32Array(1);
    crypto.getRandomValues(random);
    const code = String(100000 + (random[0] % 900000));
    const otpRecord = await zite.smsVerificationCodes.create({ record: {
      phoneNumber,
      meterNumber,
      code: await hashOtp(meterNumber, code),
      expiresAt: new Date(now + 5 * 60_000).toISOString(),
      verified: false,
      attempts: 0,
      recordType: 'OTP',
    }});

    const sms = await sendSms(phoneNumber, `Tsrukpe-Tota WATSAN: Your account verification code is ${code}. It expires in 5 minutes. Do not share it.`, OTP_SENDER_ID);
    if (!sms.sent) {
      await zite.smsVerificationCodes.update({ id: otpRecord.id, record: { verified: true, phoneNumber: '', code: '' } });
      const reason = sms.error || 'Unknown mNotify error';
      console.error('[Customer OTP] SMS delivery failed:', reason);
      return { success: false, message: `SMS sending failed (${reason}). Please contact the WATSAN office if the problem continues.` };
    }

    return {
      success: true,
      message: 'Verification code sent to the mobile number you entered.',
      maskedPhone: `+${phoneNumber.slice(0, 3)}****${phoneNumber.slice(-3)}`,
    };
  },
});
