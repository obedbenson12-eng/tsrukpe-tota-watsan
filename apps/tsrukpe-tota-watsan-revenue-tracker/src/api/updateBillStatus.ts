import { z } from 'zod';
import { createEndpoint, WaterReadings } from 'zite-integrations-backend-sdk';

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
    await WaterReadings.update({ id: input.id, record: update });
    return { success: true };
  },
});
