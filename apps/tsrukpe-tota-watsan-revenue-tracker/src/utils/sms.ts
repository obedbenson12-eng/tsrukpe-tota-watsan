/**
 * Shared mNotify SMS utility for sending SMS messages to Ghana phone numbers.
 * Uses mNotify v2 API at api.mnotify.com
 */

export function formatGhanaPhone(phone: string): string {
  let cleaned = phone.replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+233')) cleaned = cleaned.slice(1);
  else if (cleaned.startsWith('0')) cleaned = '233' + cleaned.slice(1);
  else if (!cleaned.startsWith('233')) cleaned = '233' + cleaned;
  return cleaned;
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

  const url = `https://api.mnotify.com/api/sms/quick?key=${encodeURIComponent(apiKey)}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipient: [phone],
        sender: senderId,
        message: message,
        is_schedule: false,
        schedule_date: '',
        // mNotify requires this flag for OTP traffic and rejects OTPs
        // sent without the OTP-specific message type.
        ...(senderId === OTP_SENDER_ID ? { sms_type: 'otp' } : {}),
      }),
    });
  } catch (err) {
    console.error('[SMS] Network error:', err);
    return { sent: false, error: 'Network error' };
  }

  const responseText = await response.text();
  console.log('[SMS] mNotify response:', responseText);

  try {
    const parsed = JSON.parse(responseText);
    if (parsed.status === 'success') {
      return { sent: true };
    }
    console.error('[SMS] mNotify error:', parsed.message || parsed.code);
    return { sent: false, error: `mNotify: ${parsed.message || JSON.stringify(parsed)}` };
  } catch {
    console.error('[SMS] mNotify unexpected response:', responseText);
    return { sent: false, error: `mNotify unexpected response: ${responseText.slice(0, 200)}` };
  }
}
