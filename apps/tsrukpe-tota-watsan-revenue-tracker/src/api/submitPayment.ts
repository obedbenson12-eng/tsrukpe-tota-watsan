import { z } from 'zod';
import { createEndpoint, Payments } from 'zite-integrations-backend-sdk';

async function sendHubtelSms(to: string, message: string): Promise<void> {
  const clientId = process.env.ZITE_HUBTEL_CLIENT_ID ?? '';
  const clientSecret = process.env.ZITE_HUBTEL_CLIENT_SECRET ?? '';
  const senderId = process.env.ZITE_HUBTEL_SENDER_ID ?? 'WATSAN';

  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  // Normalize Ghana phone number to international format
  let phone = to.replace(/\s+/g, '');
  if (phone.startsWith('0')) phone = '233' + phone.slice(1);
  if (!phone.startsWith('+')) phone = '+' + phone;

  await fetch('https://smsc.hubtel.com/v1/messages/send', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      From: senderId,
      To: phone,
      Content: message,
    }),
  });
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
    if (input.phoneNumber && input.phoneNumber.trim().length >= 10) {
      const formattedAmount = input.amountPaid.toLocaleString('en-GH', { minimumFractionDigits: 2 });
      const formattedDate = new Date(timestamp).toLocaleString('en-GH', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true,
      });
      const smsMessage =
        `Dear ${input.fullName}, your payment of GH${String.fromCharCode(8373)}${formattedAmount} for ${input.paymentType} has been received.\n` +
        `Receipt: #${receiptNum}\n` +
        `Date: ${formattedDate}\n` +
        `Method: ${input.paymentMethod}\n` +
        `Thank you - Tsrukpe-Tota WATSAN`;

      try {
        await sendHubtelSms(input.phoneNumber.trim(), smsMessage);
        smsSent = true;
      } catch {
        // SMS failure should not block payment recording
        smsSent = false;
      }
    }

    return { success: true, id: record.id, receiptNumber: receiptNum, timestamp, smsSent };
  },
});
