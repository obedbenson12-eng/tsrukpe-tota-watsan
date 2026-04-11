/**
 * Shared mNotify SMS utility for sending SMS messages to Ghana phone numbers.
 */

export function formatGhanaPhone(phone: string): string {
  let cleaned = phone.replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+233')) cleaned = cleaned.slice(1);
  else if (cleaned.startsWith('0')) cleaned = '233' + cleaned.slice(1);
  else if (!cleaned.startsWith('233')) cleaned = '233' + cleaned;
  return cleaned;
}

export async function sendSms(to: string, message: string): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.ZITE_MNOTIFY_API_KEY ?? '';
  const senderId = process.env.ZITE_MNOTIFY_SENDER_ID ?? 'watsantota';

  if (!apiKey) {
    console.error('[SMS] Missing mNotify API key.');
    return { sent: false, error: 'Missing mNotify API key' };
  }

  const phone = formatGhanaPhone(to);

  const url = `https://apps.mnotify.net/smsapi?key=${encodeURIComponent(apiKey)}&to=${encodeURIComponent(phone)}&msg=${encodeURIComponent(message)}&sender_id=${encodeURIComponent(senderId)}`;

  let response: Response;
  try {
    response = await fetch(url, { method: 'GET' });
  } catch (err) {
    console.error('[SMS] Network error:', err);
    return { sent: false, error: 'Network error' };
  }

  const responseText = await response.text();
  console.log('[SMS] mNotify response:', responseText);

  // mNotify returns JSON: {"status":"success","code":"1000"} or {"status":"error","code":"1004","message":"..."}
  // Parse the response to check the actual status
  try {
    const parsed = JSON.parse(responseText);
    if (parsed.code === '1000' || parsed.status === 'success') {
      return { sent: true };
    }
    console.error('[SMS] mNotify error:', parsed.message || parsed.code);
    return { sent: false, error: `mNotify: ${parsed.message || 'Error code ' + parsed.code}` };
  } catch {
    // If response is not JSON, check for plain text "1000"
    if (responseText.trim() === '1000') {
      return { sent: true };
    }
    console.error('[SMS] mNotify unexpected response:', responseText);
    return { sent: false, error: `mNotify unexpected response: ${responseText.slice(0, 200)}` };
  }
}
