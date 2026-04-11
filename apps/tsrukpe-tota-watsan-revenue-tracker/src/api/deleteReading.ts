import { z } from 'zod';
import { createEndpoint, WaterReadings } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Delete a water reading',
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input }) => {
    await WaterReadings.delete({ id: input.id });
    return { success: true };
  },
});
