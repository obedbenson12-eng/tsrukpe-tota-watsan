import { z } from 'zod';
import { createEndpoint } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Initialize a Paystack transaction and return the hosted payment page URL',
  inputSchema: z.object({
    amount: z.number(),
    customerName: z.string(),
    paymentType: z.string(),
    phone: z.string().optional(),
    collectedBy: z.string().optional(),
    customerLocation: z.string().optional(),
    callbackUrl: z.string().optional(),
    callbackBase: z.string().optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    authorizationUrl: z.string().optional(),
    reference: z.string().optional(),
    error: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const pesewas = Math.round(input.amount * 100);
    const reference = `WATSAN-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    // Encode session data in callback URL so it works even in Chrome Custom Tabs (PWA)
    const sessionParam = encodeURIComponent(
      Buffer.from(JSON.stringify({
        cn: input.customerName,
        cl: input.customerLocation ?? '',
        pt: input.paymentType,
        ph: input.phone ?? '',
        cb: input.collectedBy ?? '',
      })).toString('base64')
    );
    const callbackUrl = input.callbackBase
      ? `${input.callbackBase}${reference}`
      : `${process.env.ZITE_APP_URL}/pay?ref=${reference}&s=${sessionParam}`;

    const body = {
      amount: pesewas,
      email: 'payments@tsrukpetota-watsan.com',
      reference,
      currency: 'GHS',
      callback_url: callbackUrl,
      metadata: {
        customerName: input.customerName,
        paymentType: input.paymentType,
        phone: input.phone ?? '',
        collectedBy: input.collectedBy ?? '',
        cancel_action: `${process.env.ZITE_APP_URL}/pay`,
      },
    };

    console.log('[Paystack] Initialize transaction:', JSON.stringify({ ...body, email: '***' }));

    let res: Response;
    try {
      res = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.ZITE_PAYSTACK_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    } catch {
      return { success: false, error: 'Network error reaching Paystack. Please try again.' };
    }

    const rawText = await res.text();
    console.log('[Paystack] Initialize response:', rawText);

    let json: { status: boolean; message: string; data?: { authorization_url: string; reference: string } };
    try { json = JSON.parse(rawText); }
    catch { return { success: false, error: 'Unexpected response from Paystack.' }; }

    if (!json.status || !json.data) {
      return { success: false, error: json.message ?? 'Failed to initialize payment.' };
    }

    return {
      success: true,
      authorizationUrl: json.data.authorization_url,
      reference: json.data.reference,
    };
  },
});
