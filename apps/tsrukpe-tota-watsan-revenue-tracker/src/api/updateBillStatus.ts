import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Update bill status and optional amount paid',
  inputSchema: z.object({
    id: z.string(),
    billStatus: z.string(),
    amountPaid: z.number().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input }) => {
    const update: { billStatus: string; amountPaid?: number } = { billStatus: input.billStatus };
    if (input.amountPaid !== undefined) update.amountPaid = input.amountPaid;
    await zite.waterReadings.update({ id: input.id, record: update });
    return { success: true };
  },
});
