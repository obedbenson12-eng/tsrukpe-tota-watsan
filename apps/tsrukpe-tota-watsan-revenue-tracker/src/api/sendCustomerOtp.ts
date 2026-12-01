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
  let digits = value.replace(/\\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) digits = `233${digits.slice(1)}`;
  if (digits.length === 9) digits = `233${digits}`;
  return /^233\\d{9}$/.test(digits) ? digits : null;
}

export default createEndpoint({
  description: 'Send an activation OTP to any valid customer-selected Ghana mobile number without changing the customer profile.',
  inputSchema: z.object({ meterNumber: z.string().trim().min(1).max(80), phoneNumber: z.string().trim().min(9).max(25) }),
  outputSchema: z.object({ success: z.boolean(), message: z.string(), maskedPhone: z.string().optional() }),
  execute: async ({ input }) => {
    const meterNumber = input.meterNumber.trim();
    const customerResult = await zite.customers.findAll({ filters: { meterNumber }, limit: 2 });
    if (customerResult.records.length !== 1) {
      return { success: false, message: 'We could not find a customer account for that meter number. Please check it or contact WATSAN.' };
    }
    const customer = customerResult.records[0] as any;
    if (String(customer.status ?? '').toLowerCase() !== 'active') {
      return { success: false, message: 'This WATSAN account is not currently eligible for online activation. Please contact WATSAN.' };
    }
    const activated = await zite.customerPortalActivations.findAll({ filters: { meterNumber, activated: true }, limit: 1 });
    if (activated.records.length) return { success: false, message: 'This account is already activated. Enter your meter number to access it.' };

    const phoneNumber = normalizeGhanaPhone(input.phoneNumber);
    if (!phoneNumber) return { success: false, message: 'Enter a valid Ghana mobile number, such as 0241234567 or +233241234567.' };

    const recent = await zite.smsVerificationCodes.findAll({ filters: { meterNumber, recordType: 'OTP' }, limit: 50 });
    const recentlySent = recent.records.some((record) => record.createdAt && Date.now() - new Date(record.createdAt).getTime() >= 0 && Date.now() - new Date(record.createdAt).getTime() < 60_000);
    if (recentlySent) return { success: false, message: 'Please wait one minute before requesting another code.' };

    for (const old of recent.records.filter((record) => record.verified === false)) {
      await zite.smsVerificationCodes.update({ id: old.id, record: { verified: true, phoneNumber: '', code: '' } });
    }

    const random = new Uint32Array(1);
    crypto.getRandomValues(random);
    const code = String(100000 + (random[0] % 900000));
    const otpRecord = await zite.smsVerificationCodes.create({ record: {
      // Keep the selected destination only while this OTP is pending. It is erased on failure or after verification.
      phoneNumber,
      meterNumber,
      code: await hashOtp(meterNumber, code),
      expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
      verified: false,
      attempts: 0,
      recordType: 'OTP',
    }});

    const sms = await sendSms(phoneNumber, `Tsrukpe-Tota WATSAN: Your account activation code is ${code}. It expires in 5 minutes. Do not share it.`, OTP_SENDER_ID);
    if (!sms.sent) {
      await zite.smsVerificationCodes.update({ id: otpRecord.id, record: { verified: true, phoneNumber: '', code: '' } });
      console.error('[Customer OTP] SMS delivery failed:', sms.error ?? 'Unknown mNotify error');
      return { success: false, message: 'The SMS provider could not deliver the code. Please check the number or try again later.' };
    }

    return { success: true, message: 'Activation code sent. The number will not be added to your WATSAN customer profile.', maskedPhone: `+${phoneNumber.slice(0, 3)}****${phoneNumber.slice(-3)}` };
  },
});
