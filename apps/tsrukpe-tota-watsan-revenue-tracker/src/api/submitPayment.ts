import { z } from 'zod';
import { createEndpoint, Payments } from 'zite-integrations-backend-sdk';

async function sendHubtelSms(to: string, message: string): Promise<{ sent: boolean; error?: string }> {
  const clientId = process.env.ZITE_HUBTEL_CLIENT_ID ?? '';
  const clientSecret = process.env.ZITE_HUBTEL_CLIENT_SECRET ?? '';
  const senderId = process.env.ZITE_HUBTEL_SENDER_ID ?? 'WATSAN';

  if (!clientId || !clientSecret) {
    console.error('[SMS] Missing Hubtel credentials.');
    return { sent: false, error: 'Missing credentials' };
  }

  // Normalize Ghana phone number — Hubtel requires 233XXXXXXXXX (no + prefix)
  let phone = to.replace(/[\s\-()]/g, '');
  if (phone.startsWith('+233')) phone = phone.slice(1);       // +233... -> 233...
  else if (phone.startsWith('0')) phone = '233' + phone.slice(1); // 0XX -> 233XX
  else if (!phone.startsWith('233')) phone = '233' + phone;   // bare number

  console.log(`[SMS] Sending to ${phone} via Hubtel sender "${senderId}"`);

  // Use GET with query params — most reliable Hubtel SMS method
  const url = new URL('https://smsc.hubtel.com/v1/messages/send');
  url.searchParams.set('clientid', clientId);
  url.searchParams.set('clientsecret', clientSecret);
  url.searchParams.set('from', senderId);
  url.searchParams.set('to', phone);
  url.searchParams.set('content', message);

  let response: Response;
  try {
    response = await fetch(url.toString(), { method: 'GET' });
  } catch (err) {
    console.error('[SMS] Network error:', err);
    return { sent: false, error: 'Network error' };
  }

  const responseText = await response.text();
  console.log(`[SMS] Hubtel response status: ${response.status}, body: ${responseText}`);

  if (!response.ok) {
    return { sent: false, error: `Hubtel error ${response.status}: ${responseText}` };
  }

  return { sent: true };
}

export default createEndpoint({
  description: 'Submit a new payment record and send SMS receipt',
  inputSchema: z.object({
    fullName: z.string(),
    housePlotNumber: z.string().optional(),
    phoneNumber: z.string().optional(),
    amountPaid: z.number(),
    paymentType: z.string(),
    paymentMethod: z.string(),
    paymentDate: z.string(),
    collectedBy: z.string().optional(),
    notes: z.string().optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    id: z.string(),
    receiptNumber: z.string(),
    timestamp: z.string(),
    smsSent: z.boolean(),
    smsError: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const year = new Date().getFullYear();
    const seq = String(Date.now()).slice(-4).padStart(4, '0');
    const receiptNum = `CWSA-${year}-${seq}`;
    const timestamp = new Date().toISOString();

    const record = await Payments.create({
      record: {
        fullName: input.fullName,
        housePlotNumber: input.housePlotNumber,
        phoneNumber: input.phoneNumber,
        amountPaid: input.amountPaid,
        paymentType: input.paymentType,
        paymentMethod: input.paymentMethod,
        paymentDate: input.paymentDate,
        receiptNumber: receiptNum,
        collectedBy: input.collectedBy,
        status: 'Confirmed',
        notes: input.notes,
        paymentTimestamp: timestamp,
      },
    });

    // Send SMS if phone number is provided
    let smsSent = false;
    let smsError: string | undefined;

    if (input.phoneNumber && input.phoneNumber.trim().length >= 9) {
      const formattedAmount = input.amountPaid.toFixed(2);
      const formattedDate = new Date(timestamp).toLocaleString('en-GH', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true,
      });

      // Use plain ASCII only — avoid Unicode symbols that break SMS encoding
      const smsMessage =
        `Dear ${input.fullName}, your payment of GHC ${formattedAmount} for ${input.paymentType} has been received. ` +
        `Receipt: #${receiptNum}. ` +
        `Date: ${formattedDate}. ` +
        `Method: ${input.paymentMethod}. ` +
        `Thank you - Tsrukpe-Tota WATSAN.`;

      const result = await sendHubtelSms(input.phoneNumber.trim(), smsMessage);
      smsSent = result.sent;
      smsError = result.error;
    }

    return { success: true, id: record.id, receiptNumber: receiptNum, timestamp, smsSent, smsError };
  },
});
