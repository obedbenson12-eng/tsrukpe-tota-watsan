import { z } from 'zod';
import { createEndpoint } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Submit an OTP code to Paystack to complete a MoMo charge',
  inputSchema: z.object({
    otp: z.string(),
    reference: z.string(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    status: z.string().optional(),
    displayText: z.string().optional(),
    error: z.string().optional(),
  }),
  execute: async ({ input }) => {
    console.log('[Paystack] Submitting OTP for ref:', input.reference);

    let res: Response;
    try {
      res = await fetch('https://api.paystack.co/charge/submit_otp', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.ZITE_PAYSTACK_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ otp: input.otp, reference: input.reference }),
      });
    } catch (err) {
      console.error('[Paystack] Network error submitting OTP:', err);
      return { success: false, error: 'Network error. Please try again.' };
    }

    const rawText = await res.text();
    console.log('[Paystack] OTP submit response:', rawText);

    let json: { status: boolean; message: string; data?: { status: string; display_text?: string; message?: string } };
    try {
      json = JSON.parse(rawText);
    } catch {
      return { success: false, error: 'Unexpected response from Paystack.' };
    }

    if (!json.status || !json.data) {
      const msg = json.data?.message || json.message || 'OTP submission failed';
      return { success: false, error: msg };
    }

    return {
      success: true,
      status: json.data.status,
      displayText: json.data.display_text ?? json.data.message,
    };
  },
});
