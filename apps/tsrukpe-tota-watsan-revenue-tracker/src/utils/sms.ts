/**
 * Shared mNotify SMS utility for sending SMS messages to Ghana phone numbers.
 * Uses the mNotify BMS quick-SMS endpoint.
 *
 * mNotify's published Ghana OTP example uses local format (024xxxxxxx),
 * so normalize all accepted Ghana formats to 0XXXXXXXXX before submission.
 */
export function formatGhanaPhone(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('233') && digits.length === 12) digits = '0' + digits.slice(3);
  else if (digits.length === 9) digits = '0' + digits;
  return /^0\d{9}$/.test(digits) ? digits : digits;
}

export const OTP_SENDER_ID = 'OTPwatsan';

export async function sendSms(
  to: string,
  message: string,
  sender?: string
): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.ZITE_MNOTIFY_API_KEY ?? '';
  const senderId = sender ?? process.env.ZITE_MNOTIFY_SENDER_ID ?? 'watsantota';

  if (!apiKey) {
    console.error('[SMS] Missing mNotify API key.');
    return { sent: false, error: 'Missing mNotify API key' };
  }

  const phone = formatGhanaPhone(to);
  if (!/^0\d{9}$/.test(phone)) {
    return { sent: false, error: 'Invalid Ghana recipient number format' };
  }

  const url = `https://api.mnotify.com/api/sms/quick?key=${encodeURIComponent(apiKey)}`;
  const isOtp = senderId === OTP_SENDER_ID;

  const submit = async (otpRoute: boolean): Promise<{ response: Response; responseText: string }> => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipient: [phone],
        sender: senderId,
        message,
        is_schedule: false,
        schedule_date: '',
        ...(otpRoute ? { sms_type: 'otp' } : {}),
      }),
    });
    return { response, responseText: await response.text() };
  };

  let result: { response: Response; responseText: string };
  try {
    result = await submit(isOtp);
  } catch (err) {
    console.error('[SMS] Network error:', err);
    return { sent: false, error: 'Network error' };
  }

  console.log('[SMS] mNotify HTTP response:', result.response.status, result.responseText);

  // mNotify's OTP route debits the main wallet. If that route explicitly
  // rejects the campaign for insufficient wallet funds, retry once through
  // the standard SMS-credit route. The message remains an app-generated OTP;
  // only the provider billing route changes. A 402 means the first request
  // was rejected, so this retry does not duplicate a successfully sent SMS.
  if (
    isOtp &&
    result.response.status === 402 &&
    /insufficient wallet balance/i.test(result.responseText)
  ) {
    console.warn('[SMS] OTP wallet charge rejected; retrying once using standard SMS credits.');
    try {
      result = await submit(false);
      console.log('[SMS] mNotify standard-credit fallback response:', result.response.status, result.responseText);
    } catch (err) {
      console.error('[SMS] Standard-credit fallback network error:', err);
      return { sent: false, error: 'Network error during SMS-credit fallback' };
    }
  }

  try {
    const parsed = JSON.parse(result.responseText);
    if (result.response.ok && parsed.status === 'success') return { sent: true };
    const detail = parsed.message || parsed.code || result.responseText.slice(0, 200);
    console.error('[SMS] mNotify rejected request:', result.response.status, detail);
    return { sent: false, error: `mNotify HTTP ${result.response.status}: ${detail}` };
  } catch {
    console.error('[SMS] mNotify unexpected response:', result.response.status, result.responseText);
    return { sent: false, error: `mNotify HTTP ${result.response.status}: unexpected response` };
  }
}
