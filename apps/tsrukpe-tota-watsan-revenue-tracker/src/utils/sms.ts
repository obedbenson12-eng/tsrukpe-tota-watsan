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

export const OTP_SENDER_ID = 'WATSANTOTA';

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

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipient: [phone],
        sender: senderId,
        message,
        is_schedule: false,
        schedule_date: '',
        ...(senderId === OTP_SENDER_ID ? { sms_type: 'otp' } : {}),
      }),
    });
  } catch (err) {
    console.error('[SMS] Network error:', err);
    return { sent: false, error: 'Network error' };
  }

  const responseText = await response.text();
  console.log('[SMS] mNotify HTTP response:', response.status, responseText);

  try {
    const parsed = JSON.parse(responseText);
    if (response.ok && parsed.status === 'success') return { sent: true };
    const detail = parsed.message || parsed.code || responseText.slice(0, 200);
    console.error('[SMS] mNotify rejected request:', response.status, detail);
    return { sent: false, error: `mNotify HTTP ${response.status}: ${detail}` };
  } catch {
    console.error('[SMS] mNotify unexpected response:', response.status, responseText);
    return { sent: false, error: `mNotify HTTP ${response.status}: unexpected response` };
  }
}
