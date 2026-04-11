import { z } from 'zod';
import { createEndpoint } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Submit OTP code to Paystack to complete a MoMo charge',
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
    } catch {
      return { success: false, error: 'Network error reaching Paystack. Please try again.' };
    }

    const rawText = await res.text();
    console.log('[Paystack OTP] Response:', rawText);

    let json: { status: boolean; message: string; data?: { reference: string; status: string; display_text?: string } };
    try { json = JSON.parse(rawText); }
    catch { return { success: false, error: 'Unexpected response from Paystack.' }; }

    if (!json.status) {
      return { success: false, error: json.data?.display_text || json.message || 'OTP submission failed.' };
    }
    if (!json.data) {
      return { success: false, error: 'No data from Paystack.' };
    }

    const { status, display_text } = json.data;
    console.log('[Paystack OTP] status:', status, 'display_text:', display_text ?? '(none)');

    return {
      success: true,
      status,
      displayText: display_text ?? 'OTP accepted.',
    };
  },
});
