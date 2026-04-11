import { z } from 'zod';
import { createEndpoint } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Initialize a Paystack MoMo charge — sends a prompt/OTP to the customer phone',
  inputSchema: z.object({
    amount: z.number(),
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
  }),
  execute: async ({ input }) => {
    let phone = input.phone.replace(/[\s\-()]/g, '');
    if (phone.startsWith('+233')) phone = '0' + phone.slice(4);
    else if (phone.startsWith('233')) phone = '0' + phone.slice(3);
    if (!phone.startsWith('0')) phone = '0' + phone;

    const pesewas = Math.round(input.amount * 100);

    const body = {
      amount: pesewas,
      email: 'payments@tsrukpetota-watsan.com',
      currency: 'GHS',
      mobile_money: { phone, provider: input.provider },
    };

    console.log('[Paystack] Charge request:', JSON.stringify({ ...body, key: '***' }));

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
      return { success: false, error: 'Network error reaching Paystack. Please try again.' };
    }

    const rawText = await res.text();
    console.log('[Paystack] Response:', rawText);

    let json: { status: boolean; message: string; data?: { reference: string; status: string; display_text?: string; message?: string } };
    try { json = JSON.parse(rawText); }
    catch { return { success: false, error: 'Unexpected response from Paystack.' }; }

    const innerMessage = json.data?.message;

    if (!json.status) {
      const errorMsg = innerMessage || json.message || 'Paystack error. Please try again.';
      console.error('[Paystack] Error:', errorMsg);
      return { success: false, error: errorMsg };
    }
    if (!json.data) {
      return { success: false, error: json.message ?? 'No data from Paystack.' };
    }

    const { reference, status, display_text } = json.data;
    console.log('[Paystack] Charge — ref:', reference, 'status:', status, 'display_text:', display_text ?? '(none)');

    const acceptedStatuses = ['pending', 'pay_offline', 'send_pin', 'send_otp', 'success'];
    if (!acceptedStatuses.includes(status)) {
      return { success: false, error: innerMessage || display_text || `Unexpected status: "${status}"` };
    }

    return {
      success: true,
      reference,
      status,
      displayText: display_text ?? 'Prompt sent — please check your phone.',
    };
  },
});
