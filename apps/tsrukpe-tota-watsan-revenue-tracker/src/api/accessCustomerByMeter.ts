import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Allow meter-number-only access only when the meter belongs to exactly one customer and has completed one-time OTP activation.',
  inputSchema: z.object({ meterNumber: z.string().trim().min(1).max(80) }),
  outputSchema: z.object({
    activated: z.boolean(),
    message: z.string(),
  }),
  execute: async ({ input }) => {
    const meterNumber = input.meterNumber.trim().toUpperCase();
    const customers = await zite.customers.findAll({ filters: { meterNumber }, limit: 2 });

    if (customers.records.length === 0) {
      return { activated: false, message: 'We could not find a customer account for that meter number.' };
    }

    if (customers.records.length > 1) {
      return { activated: false, message: 'This meter number has duplicate customer records. Please contact WATSAN to verify the account.' };
    }

    const activation = await zite.customerPortalActivations.findAll({
      filters: { meterNumber, activated: true },
      limit: 1,
    });

    if (!activation.records.length) {
      return { activated: false, message: 'This meter has not been activated. Complete the one-time phone verification first.' };
    }

    return { activated: true, message: 'Account activated. You can continue with your meter number.' };
  },
});
