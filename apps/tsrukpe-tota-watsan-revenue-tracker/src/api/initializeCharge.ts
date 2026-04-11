import { z } from 'zod';
import { createEndpoint } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Initialize a Paystack MoMo charge — sends a USSD prompt to the customer phone',
  inputSchema: z.object({
    amount: z.number(), // GHS — converted to pesewas inside
    phone: z.string(),
    provider: z.enum(['mtn', 'vod', 'tgo']),
    customerName: z.string(),
    paymentType: z.string(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    reference: z.string().optional(),
    status: z.string().optional(),
    displayText: z.string().optional(),
    error: z.string().optional(),
    rawResponse: z.string().optional(),
  }),
  execute: async ({ input }) => {
    // Normalise phone — Paystack Ghana needs 0XXXXXXXXX format
    let phone = input.phone.replace(/[\s\-()]/g, '');
    if (phone.startsWith('+233')) phone = '0' + phone.slice(4);
    else if (phone.startsWith('233')) phone = '0' + phone.slice(3);
    // Ensure it starts with 0
    if (!phone.startsWith('0')) phone = '0' + phone;

    const pesewas = Math.round(input.amount * 100);

    const body = {
      amount: pesewas,
      email: 'payments@tsrukpetota-watsan.com',
      currency: 'GHS',
      mobile_money: {
        phone,
        provider: input.provider,
      },
    };

    console.log('[Paystack] Sending charge request:', JSON.stringify({ ...body, key: '***' }));

    let res: Response;
    try {
      res = await fetch('https://api.paystack.co/charge', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.ZITE_PAYSTACK_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    } catch (err) {
      console.error('[Paystack] Network error:', err);
      return { success: false, error: 'Network error reaching Paystack. Check your internet connection.' };
    }

    const rawText = await res.text();
    console.log('[Paystack] Response status:', res.status);
    console.log('[Paystack] Response body:', rawText);

    let json: { status: boolean; message: string; data?: { reference: string; status: string; display_text?: string; message?: string } };
    try {
      json = JSON.parse(rawText);
    } catch {
      return { success: false, error: `Paystack returned unexpected response: ${rawText.slice(0, 200)}`, rawResponse: rawText.slice(0, 500) };
    }

    // Extract the most specific error message available
    const innerMessage = json.data?.message;
    const outerMessage = json.message;

    if (!json.status) {
      // Prefer the inner data.message as it has the real reason (e.g. "Declined. Use test number...")
      const errorMsg = innerMessage || outerMessage || 'Paystack error — check your API key and MoMo settings';
      console.error('[Paystack] API error:', errorMsg, rawText.slice(0, 500));
      return {
        success: false,
        error: errorMsg,
        rawResponse: rawText.slice(0, 500),
      };
    }

    if (!json.data) {
      return {
        success: false,
        error: outerMessage ?? 'Paystack returned no data',
        rawResponse: rawText.slice(0, 500),
      };
    }

    const { reference, status, display_text } = json.data;
    console.log('[Paystack] Charge created — ref:', reference, 'status:', status, 'display_text:', display_text ?? '(none)');

    // Accepted statuses: pending, pay_offline, send_pin, send_otp
    const acceptedStatuses = ['pending', 'pay_offline', 'send_pin', 'send_otp', 'success'];
    if (!acceptedStatuses.includes(status)) {
      const failMessage = innerMessage || display_text || `Unexpected status: "${status}"`;
      return {
        success: false,
        error: failMessage,
        rawResponse: rawText.slice(0, 500),
      };
    }

    return {
      success: true,
      reference,
      status,
      displayText: display_text ?? 'MoMo prompt sent — customer should enter their PIN now',
    };
  },
});
