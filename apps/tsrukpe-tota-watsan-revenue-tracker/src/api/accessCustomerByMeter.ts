import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Legacy meter-only access is disabled. All customer portal sign-ins must complete OTP verification.',
  inputSchema: z.object({ meterNumber: z.string().trim().min(1).max(80) }),
  outputSchema: z.object({
    activated: z.boolean(),
    message: z.string(),
  }),
  execute: async () => ({
    activated: false,
    message: 'For your security, meter-number-only access is disabled. Request a verification code sent to the phone number registered with WATSAN.',
  }),
});
