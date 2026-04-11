import { z } from 'zod';
import { createEndpoint, WaterReadings } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Update bill status (Paid/Unpaid/Partial)',
  inputSchema: z.object({
    id: z.string(),
    billStatus: z.string(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input }) => {
    await WaterReadings.update({ id: input.id, record: { billStatus: input.billStatus } });
    return { success: true };
  },
});
