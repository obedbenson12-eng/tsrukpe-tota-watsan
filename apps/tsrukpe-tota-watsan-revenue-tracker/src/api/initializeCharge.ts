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
  }),
  execute: async ({ input }) => {
    // Normalise phone to 0XXXXXXXXX format
    let phone = input.phone.replace(/[\s\-()]/g, '');
    if (phone.startsWith('+233')) phone = '0' + phone.slice(4);
    else if (phone.startsWith('233')) phone = '0' + phone.slice(3);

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

    const res = await fetch('https://api.paystack.co/charge', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.ZITE_PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const json = await res.json() as {
      status: boolean;
      message: string;
      data?: { reference: string; status: string; display_text?: string };
    };

    if (!json.status || !json.data) {
      return { success: false, error: json.message ?? 'Paystack error' };
    }

    return {
      success: true,
      reference: json.data.reference,
      status: json.data.status,
      displayText: json.data.display_text ?? 'MoMo prompt sent to customer phone',
    };
  },
});
